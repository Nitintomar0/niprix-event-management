-- =============================================================================
-- NIPRIX Event Management — Atomic Public Registration, Idempotency & Confirmation
-- Migration: 20261210000600_atomic_registration_and_confirmation.sql
--
-- Scope:
--   1. Adds idempotency_key and confirmation_token columns to `public.registrations`
--      with uniqueness guarantees so duplicate clicks/retries cannot overbook.
--   2. Creates `public.registration_email_deliveries` outbox/status log table
--      (private to active organization owners).
--   3. Creates `public.registration_rate_limits` table storing SHA-256 requester
--      fingerprints only (zero raw IPs, zero public privileges).
--   4. Adds three hardened SECURITY DEFINER RPCs:
--        - `public.submit_public_registration(...)` (event-then-ticket FOR UPDATE lock)
--        - `public.get_public_registration_confirmation(...)` (zero-PII confirmation read)
--        - `public.record_registration_email_delivery(...)` (token-gated delivery status log)
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_existing_desc text;
BEGIN
  IF to_regclass('public.registrations') IS NULL
    OR to_regclass('public.registration_forms') IS NULL
    OR to_regclass('public.registration_fields') IS NULL
    OR to_regclass('public.registration_answers') IS NULL
    OR to_regclass('public.ticket_categories') IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM pg_proc AS p
      INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname = 'get_public_event_ticket_summary'
    )
  THEN
    RAISE EXCEPTION 'Migration 20261210000600 requires migrations 20261209000100 through 20261210000500 to be applied first.';
  END IF;

  SELECT pg_catalog.obj_description(p.oid, 'pg_proc')
  INTO v_existing_desc
  FROM pg_proc AS p
  INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'submit_public_registration'
  LIMIT 1;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'events'
      AND column_name IN ('gallery_paths', 'moderation_status')
  ) OR COALESCE(v_existing_desc, '') ~ '\[migration:(20261211000700|20261211000800|20261211000900)\]' THEN
    RAISE EXCEPTION 'Migration 20261210000600 cannot overwrite newer submit_public_registration hardening from 20261211000700/000800/000900.';
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 1. ADD IDEMPOTENCY & CONFIRMATION TOKEN COLUMNS TO REGISTRATIONS
-- -----------------------------------------------------------------------------
ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS confirmation_token text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'registrations_confirmation_token_unique'
      AND conrelid = 'public.registrations'::regclass
  ) THEN
    ALTER TABLE public.registrations
      ADD CONSTRAINT registrations_confirmation_token_unique UNIQUE (confirmation_token);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'registrations_confirmation_token_format_check'
      AND conrelid = 'public.registrations'::regclass
  ) THEN
    ALTER TABLE public.registrations
      ADD CONSTRAINT registrations_confirmation_token_format_check CHECK (
        confirmation_token IS NULL OR confirmation_token ~ '^[0-9a-f]{32,64}$'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'registrations_idempotency_key_nonblank_check'
      AND conrelid = 'public.registrations'::regclass
  ) THEN
    ALTER TABLE public.registrations
      ADD CONSTRAINT registrations_idempotency_key_nonblank_check CHECK (
        idempotency_key IS NULL OR (char_length(btrim(idempotency_key)) BETWEEN 8 AND 128)
      );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_event_idempotency
  ON public.registrations (event_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. PRIVATE EMAIL DELIVERY OUTBOX / TRACKING TABLE
-- Stores Resend dispatch state per registration without rolling back reserved seats
-- if email delivery fails. Restricted from anonymous visitors.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.registration_email_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL UNIQUE REFERENCES public.registrations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'sent', 'failed', 'not_configured')
  ),
  provider text NOT NULL DEFAULT 'resend',
  provider_message_id text,
  error_message text,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_attempt_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reg_email_deliveries_event_status
  ON public.registration_email_deliveries (event_id, status);

DROP TRIGGER IF EXISTS trg_reg_email_deliveries_set_updated_at ON public.registration_email_deliveries;
CREATE TRIGGER trg_reg_email_deliveries_set_updated_at
  BEFORE UPDATE ON public.registration_email_deliveries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.registration_email_deliveries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.registration_email_deliveries FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.registration_email_deliveries TO authenticated;

DROP POLICY IF EXISTS registration_email_deliveries_owner_select ON public.registration_email_deliveries;
CREATE POLICY registration_email_deliveries_owner_select
  ON public.registration_email_deliveries
  FOR SELECT
  TO authenticated
  USING (app_private.is_event_owner(event_id));

-- -----------------------------------------------------------------------------
-- 3. PRIVATE HASHED RATE LIMIT BUCKETS (SERVERLESS ANTI-ABUSE)
-- Only keyed by hashed (SHA-256) requester fingerprint; zero raw IPs persisted.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.registration_rate_limits (
  scope_key text PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  attempt_count integer NOT NULL DEFAULT 1 CHECK (attempt_count >= 1)
);

ALTER TABLE public.registration_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.registration_rate_limits FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. ATOMIC PUBLIC REGISTRATION RPC
-- Serializes event row (`FOR UPDATE`) -> ticket_category row (`FOR UPDATE`),
-- enforces idempotency, capacity, windows, active form fields, and writes
-- registrations + registration_answers + outbox entry in a single transaction.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_public_registration(
  p_slug text,
  p_ticket_category_id uuid,
  p_idempotency_key text,
  p_participant_name text,
  p_email text,
  p_phone text,
  p_answers jsonb,
  p_requester_fingerprint text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_slug text;
  v_idempotency_key text;
  v_participant_name text;
  v_email text;
  v_phone text;
  v_event record;
  v_org_name text;
  v_existing record;
  v_existing_cat_name text;
  v_existing_email_status text;
  v_ticket record;
  v_form record;
  v_event_occupied bigint;
  v_cat_occupied bigint;
  v_rate_row record;
  v_rate_scope text;
  v_effective_start timestamptz;
  v_effective_end timestamptz;
  v_registration_id uuid;
  v_registration_code text;
  v_confirmation_token text;
  v_created_at timestamptz;
  v_attempt integer;
  v_field record;
  v_item jsonb;
  v_item_field_id uuid;
  v_item_field_key text;
  v_submitted_map jsonb := '{}'::jsonb;
  v_allowed_ids uuid[] := ARRAY[]::uuid[];
  v_answer_val jsonb;
  v_answer_text text;
  v_choice_elem text;
  v_valid_choice boolean;
  v_year_str text := to_char(now() AT TIME ZONE 'UTC', 'YYYY');
  v_rand_suffix text;
BEGIN
  v_slug := btrim(COALESCE(p_slug, ''));
  v_idempotency_key := btrim(COALESCE(p_idempotency_key, ''));
  v_participant_name := btrim(COALESCE(p_participant_name, ''));
  v_email := lower(btrim(COALESCE(p_email, '')));
  v_phone := NULLIF(btrim(COALESCE(p_phone, '')), '');

  IF v_slug = '' OR v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'event_not_found', 'error', 'Event not found.');
  END IF;

  IF p_ticket_category_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_ticket_category', 'error', 'Select a valid ticket category.');
  END IF;

  IF char_length(v_idempotency_key) < 8 OR char_length(v_idempotency_key) > 128 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_request', 'error', 'Invalid registration submission key.');
  END IF;

  IF char_length(v_participant_name) = 0 OR char_length(v_participant_name) > 200 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Participant name is required.');
  END IF;

  IF char_length(v_email) < 3 OR char_length(v_email) > 320 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'A valid participant email address is required.');
  END IF;

  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) > 60 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Submitted registration answers payload is invalid.');
  END IF;

  -- 1. Lock the event row first (authoritative serialization point)
  SELECT
    e.id,
    e.organization_id,
    e.name,
    e.slug,
    e.start_at,
    e.end_at,
    e.timezone,
    e.event_mode,
    e.venue_name,
    e.venue_address,
    e.max_capacity,
    e.registration_start_at,
    e.registration_end_at,
    e.status,
    e.registration_open
  INTO v_event
  FROM public.events AS e
  WHERE e.slug = v_slug
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'event_not_found', 'error', 'Event not found.');
  END IF;

  SELECT o.organization_name
  INTO v_org_name
  FROM public.organizations AS o
  WHERE o.id = v_event.organization_id
    AND o.status = 'active';

  IF NOT FOUND OR v_event.status <> 'published' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'event_not_published', 'error', 'This event is not currently accepting public registrations.');
  END IF;

  -- 2. Check idempotent retry BEFORE rate limiting or seat checks so legitimate
  -- retries always recover their original reservation safely.
  SELECT
    r.id,
    r.registration_code,
    r.confirmation_token,
    r.ticket_category_id,
    r.created_at
  INTO v_existing
  FROM public.registrations AS r
  WHERE r.event_id = v_event.id
    AND r.idempotency_key = v_idempotency_key
  LIMIT 1;

  IF FOUND THEN
    SELECT tc.name
    INTO v_existing_cat_name
    FROM public.ticket_categories AS tc
    WHERE tc.id = v_existing.ticket_category_id;

    SELECT ed.status
    INTO v_existing_email_status
    FROM public.registration_email_deliveries AS ed
    WHERE ed.registration_id = v_existing.id;

    RETURN jsonb_build_object(
      'ok', true,
      'idempotent_replay', true,
      'registration_id', v_existing.id,
      'registration_code', v_existing.registration_code,
      'confirmation_token', v_existing.confirmation_token,
      'event_id', v_event.id,
      'event_name', v_event.name,
      'event_slug', v_event.slug,
      'start_at', v_event.start_at,
      'end_at', v_event.end_at,
      'timezone', v_event.timezone,
      'event_mode', v_event.event_mode,
      'venue_name', v_event.venue_name,
      'venue_address', v_event.venue_address,
      'organization_name', v_org_name,
      'ticket_category_name', COALESCE(v_existing_cat_name, 'General Pass'),
      'created_at', v_existing.created_at,
      'email_status', COALESCE(v_existing_email_status, 'pending')
    );
  END IF;

  -- 3. Serverless sliding-window rate limit check (hashed fingerprint only)
  IF p_requester_fingerprint IS NOT NULL AND char_length(btrim(p_requester_fingerprint)) BETWEEN 16 AND 128 THEN
    v_rate_scope := v_event.id::text || ':' || btrim(p_requester_fingerprint);

    SELECT rl.scope_key, rl.window_started_at, rl.attempt_count
    INTO v_rate_row
    FROM public.registration_rate_limits AS rl
    WHERE rl.scope_key = v_rate_scope
    FOR UPDATE;

    IF NOT FOUND THEN
      INSERT INTO public.registration_rate_limits (scope_key, window_started_at, attempt_count)
      VALUES (v_rate_scope, now(), 1);
    ELSIF now() - v_rate_row.window_started_at > interval '10 minutes' THEN
      UPDATE public.registration_rate_limits
      SET window_started_at = now(), attempt_count = 1
      WHERE scope_key = v_rate_scope;
    ELSIF v_rate_row.attempt_count >= 15 THEN
      RETURN jsonb_build_object(
        'ok', false,
        'code', 'rate_limited',
        'error', 'Too many registration attempts detected. Please wait a few minutes before trying again.'
      );
    ELSE
      UPDATE public.registration_rate_limits
      SET attempt_count = attempt_count + 1
      WHERE scope_key = v_rate_scope;
    END IF;
  END IF;

  -- 4. Verify event registration availability & window
  IF NOT v_event.registration_open THEN
    RETURN jsonb_build_object('ok', false, 'code', 'registration_closed', 'error', 'Registration is currently closed for this event.');
  END IF;

  IF v_event.registration_start_at IS NOT NULL AND now() < v_event.registration_start_at THEN
    RETURN jsonb_build_object('ok', false, 'code', 'registration_not_started', 'error', 'Registration for this event has not started yet.');
  END IF;

  IF v_event.registration_end_at IS NOT NULL AND now() > v_event.registration_end_at THEN
    RETURN jsonb_build_object('ok', false, 'code', 'registration_closed', 'error', 'The registration window for this event has closed.');
  END IF;

  -- 5. Lock ticket category second (consistent lock order prevents deadlocks)
  SELECT
    tc.id,
    tc.event_id,
    tc.name,
    tc.quantity,
    tc.is_active,
    tc.registration_start_at,
    tc.registration_end_at
  INTO v_ticket
  FROM public.ticket_categories AS tc
  WHERE tc.id = p_ticket_category_id
    AND tc.event_id = v_event.id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_ticket_category', 'error', 'Selected ticket category does not belong to this event.');
  END IF;

  IF NOT v_ticket.is_active THEN
    RETURN jsonb_build_object('ok', false, 'code', 'ticket_disabled', 'error', 'Selected ticket category is currently unavailable.');
  END IF;

  v_effective_start := COALESCE(v_ticket.registration_start_at, v_event.registration_start_at);
  v_effective_end := COALESCE(v_ticket.registration_end_at, v_event.registration_end_at);

  IF v_effective_start IS NOT NULL AND now() < v_effective_start THEN
    RETURN jsonb_build_object('ok', false, 'code', 'registration_not_started', 'error', 'Registration for this ticket category has not started yet.');
  END IF;

  IF v_effective_end IS NOT NULL AND now() > v_effective_end THEN
    RETURN jsonb_build_object('ok', false, 'code', 'registration_closed', 'error', 'The registration window for this ticket category has closed.');
  END IF;

  -- 6. Authoritative seat occupancy counts inside locked transaction
  SELECT COUNT(*)::bigint
  INTO v_event_occupied
  FROM public.registrations AS r
  WHERE r.event_id = v_event.id
    AND r.status <> 'cancelled';

  IF v_event_occupied >= v_event.max_capacity THEN
    RETURN jsonb_build_object('ok', false, 'code', 'event_sold_out', 'error', 'This event has reached its maximum capacity.');
  END IF;

  SELECT COUNT(*)::bigint
  INTO v_cat_occupied
  FROM public.registrations AS r
  WHERE r.event_id = v_event.id
    AND r.ticket_category_id = v_ticket.id
    AND r.status <> 'cancelled';

  IF v_cat_occupied >= v_ticket.quantity THEN
    RETURN jsonb_build_object('ok', false, 'code', 'ticket_sold_out', 'error', 'This ticket category is sold out.');
  END IF;

  -- 7. Verify active registration form & validate answers against saved enabled fields
  SELECT rf.id, rf.is_active
  INTO v_form
  FROM public.registration_forms AS rf
  WHERE rf.event_id = v_event.id
    AND rf.is_active = true
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'form_unavailable', 'error', 'Registration form is not currently active for this event.');
  END IF;

  -- Index submitted answers keyed by field_id::text and reject malformed entries
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_answers)
  LOOP
    IF jsonb_typeof(v_item) <> 'object'
       OR NULLIF(btrim(COALESCE(v_item ->> 'registration_field_id', '')), '') IS NULL
       OR NULLIF(btrim(COALESCE(v_item ->> 'field_key', '')), '') IS NULL
    THEN
      RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Malformed registration answer item.');
    END IF;

    BEGIN
      v_item_field_id := (v_item ->> 'registration_field_id')::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Invalid registration field identifier.');
    END;

    v_item_field_key := btrim(v_item ->> 'field_key');

    -- Verify field belongs to this active form, is enabled, and matches field_key
    PERFORM 1
    FROM public.registration_fields AS f
    WHERE f.id = v_item_field_id
      AND f.registration_form_id = v_form.id
      AND f.field_key = v_item_field_key
      AND f.is_enabled = true;

    IF NOT FOUND THEN
      RETURN jsonb_build_object(
        'ok', false,
        'code', 'invalid_field',
        'error', 'One or more submitted fields are invalid or disabled for this event form.'
      );
    END IF;

    IF v_submitted_map ? v_item_field_id::text THEN
      RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Duplicate answer submitted for the same field.');
    END IF;

    v_submitted_map := jsonb_set(
      v_submitted_map,
      ARRAY[v_item_field_id::text],
      COALESCE(v_item -> 'answer', 'null'::jsonb)
    );
  END LOOP;

  -- Validate every enabled field belonging to this form
  FOR v_field IN
    SELECT
      f.id,
      f.field_key,
      f.label,
      f.field_type,
      f.is_required,
      f.options
    FROM public.registration_fields AS f
    WHERE f.registration_form_id = v_form.id
      AND f.is_enabled = true
    ORDER BY f.sort_order ASC, f.created_at ASC
  LOOP
    v_allowed_ids := array_append(v_allowed_ids, v_field.id);
    v_answer_val := COALESCE(v_submitted_map -> v_field.id::text, '""'::jsonb);

    IF v_field.field_type = 'checkbox' THEN
      IF jsonb_typeof(v_answer_val) <> 'array' THEN
        RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Invalid selection format for %s.', v_field.label));
      END IF;
      IF v_field.is_required AND jsonb_array_length(v_answer_val) = 0 THEN
        RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Select at least one option for %s.', v_field.label));
      END IF;
      FOR v_choice_elem IN SELECT jsonb_array_elements_text(v_answer_val)
      LOOP
        SELECT EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(v_field.options) AS opt WHERE opt = v_choice_elem
        ) INTO v_valid_choice;
        IF NOT v_valid_choice THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Invalid option submitted for %s.', v_field.label));
        END IF;
      END LOOP;
    ELSE
      v_answer_text := btrim(COALESCE(v_answer_val #>> '{}', ''));
      IF v_field.is_required AND char_length(v_answer_text) = 0 THEN
        RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('%s is required.', v_field.label));
      END IF;
      IF char_length(v_answer_text) > 5000 THEN
        RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('%s exceeds maximum allowed answer length.', v_field.label));
      END IF;
      IF v_field.field_type IN ('dropdown', 'radio') AND char_length(v_answer_text) > 0 THEN
        SELECT EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(v_field.options) AS opt WHERE opt = v_answer_text
        ) INTO v_valid_choice;
        IF NOT v_valid_choice THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Invalid option selected for %s.', v_field.label));
        END IF;
      END IF;
    END IF;
  END LOOP;

  IF COALESCE(array_length(v_allowed_ids, 1), 0) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'form_unavailable', 'error', 'Registration form has no active fields.');
  END IF;

  -- 8. Generate CSPRNG confirmation token & unique human-readable code
  v_confirmation_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  FOR v_attempt IN 1..5 LOOP
    v_rand_suffix := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    v_registration_code := 'NIPRIX-' || v_year_str || '-' || v_rand_suffix;

    BEGIN
      INSERT INTO public.registrations (
        event_id,
        ticket_category_id,
        registration_code,
        participant_name,
        email,
        phone,
        status,
        idempotency_key,
        confirmation_token
      )
      VALUES (
        v_event.id,
        v_ticket.id,
        v_registration_code,
        v_participant_name,
        v_email,
        v_phone,
        'confirmed',
        v_idempotency_key,
        v_confirmation_token
      )
      RETURNING id, created_at INTO v_registration_id, v_created_at;

      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt = 5 THEN
        RETURN jsonb_build_object('ok', false, 'code', 'code_collision', 'error', 'Unable to allocate unique registration code. Please retry.');
      END IF;
    END;
  END LOOP;

  -- 9. Persist authoritative snapshot of every enabled field answer
  INSERT INTO public.registration_answers (
    registration_id,
    registration_field_id,
    field_key,
    field_label,
    field_type,
    answer
  )
  SELECT
    v_registration_id,
    f.id,
    f.field_key,
    f.label,
    f.field_type,
    CASE
      WHEN f.field_type = 'checkbox' THEN COALESCE(v_submitted_map -> f.id::text, '[]'::jsonb)
      ELSE to_jsonb(btrim(COALESCE((v_submitted_map -> f.id::text) #>> '{}', '')))
    END
  FROM public.registration_fields AS f
  WHERE f.id = ANY(v_allowed_ids)
  ORDER BY f.sort_order ASC, f.created_at ASC;

  -- 10. Create initial outbox record for confirmation email delivery tracking
  INSERT INTO public.registration_email_deliveries (
    registration_id,
    event_id,
    status,
    provider
  )
  VALUES (
    v_registration_id,
    v_event.id,
    'pending',
    'resend'
  );

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent_replay', false,
    'registration_id', v_registration_id,
    'registration_code', v_registration_code,
    'confirmation_token', v_confirmation_token,
    'event_id', v_event.id,
    'event_name', v_event.name,
    'event_slug', v_event.slug,
    'start_at', v_event.start_at,
    'end_at', v_event.end_at,
    'timezone', v_event.timezone,
    'event_mode', v_event.event_mode,
    'venue_name', v_event.venue_name,
    'venue_address', v_event.venue_address,
    'organization_name', v_org_name,
    'ticket_category_name', v_ticket.name,
    'created_at', v_created_at,
    'email_status', 'pending'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_registration(text, uuid, text, text, text, text, jsonb, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_public_registration(text, uuid, text, text, text, text, jsonb, text)
  TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. SANITIZED PUBLIC CONFIRMATION LOOKUP RPC (ZERO PII)
-- Resolves only confirmed/valid registration belonging to the requested slug
-- and matching 64-char CSPRNG confirmation token.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_registration_confirmation(
  p_slug text,
  p_confirmation_token text
)
RETURNS TABLE (
  registration_id uuid,
  registration_code text,
  registration_status text,
  created_at timestamptz,
  event_name text,
  event_slug text,
  start_at timestamptz,
  end_at timestamptz,
  timezone text,
  event_mode text,
  venue_name text,
  organization_name text,
  ticket_category_name text,
  email_status text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_slug text;
  v_token text;
BEGIN
  v_slug := btrim(COALESCE(p_slug, ''));
  v_token := lower(btrim(COALESCE(p_confirmation_token, '')));

  IF v_slug = '' OR v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
    RETURN;
  END IF;

  IF v_token = '' OR v_token !~ '^[0-9a-f]{32,64}$' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    r.id AS registration_id,
    r.registration_code,
    r.status AS registration_status,
    r.created_at,
    e.name AS event_name,
    e.slug AS event_slug,
    e.start_at,
    e.end_at,
    e.timezone,
    e.event_mode,
    e.venue_name,
    o.organization_name,
    tc.name AS ticket_category_name,
    COALESCE(ed.status, 'pending') AS email_status
  FROM public.registrations AS r
  INNER JOIN public.events AS e
    ON e.id = r.event_id
  INNER JOIN public.organizations AS o
    ON o.id = e.organization_id
  INNER JOIN public.ticket_categories AS tc
    ON tc.id = r.ticket_category_id
  LEFT JOIN public.registration_email_deliveries AS ed
    ON ed.registration_id = r.id
  WHERE e.slug = v_slug
    AND r.confirmation_token = v_token
    AND e.status = 'published'
    AND o.status = 'active';
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_registration_confirmation(text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_registration_confirmation(text, text)
  TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. TOKEN-GATED EMAIL DELIVERY STATUS LOGGER RPC
-- Updates outbox state ONLY when caller holds matching registration_id + secret
-- confirmation_token. Never alters registration status or capacity.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_registration_email_delivery(
  p_registration_id uuid,
  p_confirmation_token text,
  p_status text,
  p_provider_message_id text DEFAULT NULL,
  p_error_message text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_token text;
  v_status text;
BEGIN
  v_token := lower(btrim(COALESCE(p_confirmation_token, '')));
  v_status := btrim(COALESCE(p_status, ''));

  IF p_registration_id IS NULL OR v_token !~ '^[0-9a-f]{32,64}$' THEN
    RETURN false;
  END IF;

  IF v_status NOT IN ('sent', 'failed', 'not_configured') THEN
    RETURN false;
  END IF;

  PERFORM 1
  FROM public.registrations AS r
  WHERE r.id = p_registration_id
    AND r.confirmation_token = v_token;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE public.registration_email_deliveries
  SET
    status = v_status,
    provider_message_id = NULLIF(btrim(COALESCE(p_provider_message_id, '')), ''),
    error_message = LEFT(NULLIF(btrim(COALESCE(p_error_message, '')), ''), 400),
    attempts = attempts + 1,
    last_attempt_at = now(),
    sent_at = CASE WHEN v_status = 'sent' THEN COALESCE(sent_at, now()) ELSE sent_at END
  WHERE registration_id = p_registration_id;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.record_registration_email_delivery(uuid, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_registration_email_delivery(uuid, text, text, text, text)
  TO anon, authenticated;

COMMENT ON FUNCTION public.submit_public_registration(text, uuid, text, text, text, text, jsonb, text) IS
  'Atomically creates a participant registration with idempotency, capacity locking, and server-side rate limiting. [migration:20261210000600]';

COMMIT;
