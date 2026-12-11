-- =============================================================================
-- NIPRIX Event Management — Defense-in-Depth Field-Type Validation in Registration RPC
-- Migration: 20261211000700_harden_registration_rpc_validation.sql
--
-- Scope:
--   Additive patch to `public.submit_public_registration(...)` (requires
--   `20261210000500` and `20261210000600`) that mirrors Next.js server-side
--   field validation directly inside PostgreSQL so direct PostgREST RPC
--   callers cannot bypass:
--     - `email` syntax & length checks
--     - International `phone` format & 7..15 digit count checks
--     - Finite `number` parsing plus `validation_rules.min` / `max` bounds
--     - Strict ISO `YYYY-MM-DD` calendar `date` checks
--     - Text `validation_rules.minLength` / `maxLength` bounds
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_existing_desc text;
BEGIN
  IF to_regclass('public.registration_rate_limits') IS NULL
    OR to_regclass('public.registration_email_deliveries') IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'registrations'
        AND column_name = 'idempotency_key'
    )
    OR NOT EXISTS (
      SELECT 1
      FROM pg_proc AS p
      INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname = 'submit_public_registration'
    )
  THEN
    RAISE EXCEPTION 'Migration 20261211000700 requires 20261210000600_atomic_registration_and_confirmation.sql to be applied first.';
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
  ) OR COALESCE(v_existing_desc, '') ~ '\[migration:(20261211000800|20261211000900)\]' THEN
    RAISE EXCEPTION 'Migration 20261211000700 cannot overwrite newer file-upload or moderation hardening from 20261211000800/000900.';
  END IF;
END
$$;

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
  v_phone_digits text;
  v_parsed_num double precision;
  v_rule_min_len integer;
  v_rule_max_len integer;
  v_rule_min double precision;
  v_rule_max double precision;
  v_parsed_date date;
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

  IF char_length(v_participant_name) < 2 OR char_length(v_participant_name) > 200 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Participant name must be between 2 and 200 characters.');
  END IF;

  IF char_length(v_email) < 3 OR char_length(v_email) > 320 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'A valid participant email address is required.');
  END IF;

  IF v_phone IS NOT NULL THEN
    v_phone_digits := regexp_replace(v_phone, '\D', '', 'g');
    IF v_phone !~ '^\+?[0-9\s\-().]{7,24}$' OR char_length(v_phone_digits) < 7 OR char_length(v_phone_digits) > 15 THEN
      RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Enter a valid international phone number.');
    END IF;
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

  -- 2. Check idempotent retry BEFORE rate limiting or capacity checks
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

  -- Validate every enabled field belonging to this form + custom validation_rules
  FOR v_field IN
    SELECT
      f.id,
      f.field_key,
      f.label,
      f.field_type,
      f.is_required,
      f.options,
      f.validation_rules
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
      IF jsonb_array_length(v_answer_val) > 50 THEN
        RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Too many selections submitted for %s.', v_field.label));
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

      IF char_length(v_answer_text) > 0 THEN
        IF v_field.field_type = 'email' THEN
          IF char_length(v_answer_text) > 320 OR v_answer_text !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Enter a valid email address for %s.', v_field.label));
          END IF;
        ELSIF v_field.field_type = 'phone' THEN
          v_phone_digits := regexp_replace(v_answer_text, '\D', '', 'g');
          IF v_answer_text !~ '^\+?[0-9\s\-().]{7,24}$' OR char_length(v_phone_digits) < 7 OR char_length(v_phone_digits) > 15 THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Enter a valid phone number for %s.', v_field.label));
          END IF;
        ELSIF v_field.field_type = 'number' THEN
          BEGIN
            v_parsed_num := v_answer_text::double precision;
            IF v_parsed_num::text IN ('NaN', 'Infinity', '-Infinity') THEN
              RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('%s must be a valid number.', v_field.label));
            END IF;
          EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('%s must be a valid number.', v_field.label));
          END;

          IF jsonb_typeof(v_field.validation_rules -> 'min') = 'number' THEN
            v_rule_min := (v_field.validation_rules ->> 'min')::double precision;
            IF v_parsed_num < v_rule_min THEN
              RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('%s must be at least %s.', v_field.label, v_rule_min));
            END IF;
          END IF;

          IF jsonb_typeof(v_field.validation_rules -> 'max') = 'number' THEN
            v_rule_max := (v_field.validation_rules ->> 'max')::double precision;
            IF v_parsed_num > v_rule_max THEN
              RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('%s must be %s or less.', v_field.label, v_rule_max));
            END IF;
          END IF;
        ELSIF v_field.field_type = 'date' THEN
          IF v_answer_text !~ '^\d{4}-\d{2}-\d{2}$' THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Enter a valid date for %s.', v_field.label));
          END IF;
          BEGIN
            v_parsed_date := to_date(v_answer_text, 'YYYY-MM-DD');
            IF to_char(v_parsed_date, 'YYYY-MM-DD') <> v_answer_text THEN
              RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Enter a valid calendar date for %s.', v_field.label));
            END IF;
          EXCEPTION WHEN others THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Enter a valid date for %s.', v_field.label));
          END;
        ELSIF v_field.field_type IN ('dropdown', 'radio') THEN
          SELECT EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(v_field.options) AS opt WHERE opt = v_answer_text
          ) INTO v_valid_choice;
          IF NOT v_valid_choice THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Invalid option selected for %s.', v_field.label));
          END IF;
        ELSIF v_field.field_type IN ('short_text', 'long_text') THEN
          IF jsonb_typeof(v_field.validation_rules -> 'minLength') = 'number' THEN
            v_rule_min_len := GREATEST(0, (v_field.validation_rules ->> 'minLength')::integer);
            IF char_length(v_answer_text) < v_rule_min_len THEN
              RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('%s must be at least %s characters.', v_field.label, v_rule_min_len));
            END IF;
          END IF;

          IF jsonb_typeof(v_field.validation_rules -> 'maxLength') = 'number' THEN
            v_rule_max_len := GREATEST(0, (v_field.validation_rules ->> 'maxLength')::integer);
            IF char_length(v_answer_text) > v_rule_max_len THEN
              RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('%s must be %s characters or fewer.', v_field.label, v_rule_max_len));
            END IF;
          END IF;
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

COMMENT ON FUNCTION public.submit_public_registration(text, uuid, text, text, text, text, jsonb, text) IS
  'Atomically creates a participant registration with strict database-level field-type validation. [migration:20261211000700]';

COMMIT;
