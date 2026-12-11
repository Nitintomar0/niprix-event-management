-- =============================================================================
-- NIPRIX Event Management — Bonus Event Media, Multiple Templates & Private File Uploads
-- Migration: 20261211000800_bonus_media_templates_uploads.sql
--
-- Scope (Forward-only; preserves all 000100–000700 tables and behavior):
--   1. Adds `online_meeting_url`, `promo_video_url`, and `gallery_paths` to `public.events`.
--   2. Extends `field_type` on `public.registration_fields` & `public.registration_answers`
--      to allow `'file'` alongside the existing 9 field types.
--   3. Adds Storage RLS helpers & policies for private bucket `niprix-participant-uploads`
--      so visitors can upload PDF/JPEG/PNG/WebP registration attachments ONLY to open,
--      published events that configure an enabled `'file'` field, with ZERO anonymous `SELECT`,
--      `UPDATE`, or `DELETE` privileges, and strict organization-owner download access.
--   4. Adds `public.reserve_participant_upload_slot(...)` for server-side rate-limited
--      single-use upload slots and updates `public.submit_public_registration(...)` to validate
--      `'file'` answer metadata, authoritative `storage.objects` existence, single-use slots,
--      and safe numeric bounds inside the atomic registration transaction.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_existing_desc text;
BEGIN
  IF to_regclass('public.events') IS NULL
    OR to_regclass('public.organizations') IS NULL
    OR to_regclass('public.registration_forms') IS NULL
    OR to_regclass('public.registration_fields') IS NULL
    OR to_regclass('public.registration_answers') IS NULL
    OR to_regclass('public.registration_rate_limits') IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM pg_proc AS p
      INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname = 'submit_public_registration'
    )
  THEN
    RAISE EXCEPTION 'Migration 20261211000800 requires migrations 20261209000100 through 20261211000700 to be applied first.';
  END IF;

  SELECT pg_catalog.obj_description(p.oid, 'pg_proc')
  INTO v_existing_desc
  FROM pg_proc AS p
  INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'submit_public_registration'
  LIMIT 1;

  IF NOT (COALESCE(v_existing_desc, '') ~ '\[migration:(20261211000700|20261211000800)\]') THEN
    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'events'
        AND column_name = 'moderation_status'
    ) OR COALESCE(v_existing_desc, '') ~ '\[migration:20261211000900\]' THEN
      RAISE EXCEPTION 'Migration 20261211000800 cannot overwrite newer moderation hardening from 20261211000900.';
    END IF;

    RAISE EXCEPTION 'Migration 20261211000800 requires 20261211000700_harden_registration_rpc_validation.sql to be applied first.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'events'
      AND column_name = 'moderation_status'
  ) OR COALESCE(v_existing_desc, '') ~ '\[migration:20261211000900\]' THEN
    RAISE EXCEPTION 'Migration 20261211000800 cannot overwrite newer moderation hardening from 20261211000900.';
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 1. EXTEND EVENTS WITH ONLINE MEETING LINK, GALLERY IMAGES & PROMO VIDEO
-- -----------------------------------------------------------------------------
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS online_meeting_url text,
  ADD COLUMN IF NOT EXISTS promo_video_url text,
  ADD COLUMN IF NOT EXISTS gallery_paths jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'events_gallery_paths_array_check'
      AND conrelid = 'public.events'::regclass
  ) THEN
    ALTER TABLE public.events
      ADD CONSTRAINT events_gallery_paths_array_check CHECK (
        jsonb_typeof(gallery_paths) = 'array'
        AND jsonb_array_length(gallery_paths) <= 12
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'events_online_meeting_url_check'
      AND conrelid = 'public.events'::regclass
  ) THEN
    ALTER TABLE public.events
      ADD CONSTRAINT events_online_meeting_url_check CHECK (
        online_meeting_url IS NULL
        OR char_length(btrim(online_meeting_url)) = 0
        OR online_meeting_url ~* '^https?://'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'events_promo_video_url_check'
      AND conrelid = 'public.events'::regclass
  ) THEN
    ALTER TABLE public.events
      ADD CONSTRAINT events_promo_video_url_check CHECK (
        promo_video_url IS NULL
        OR char_length(btrim(promo_video_url)) = 0
        OR promo_video_url ~* '^https?://'
      );
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. EXTEND FIELD_TYPE CHECK CONSTRAINTS ON REGISTRATION FIELDS & ANSWERS
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_conname text;
BEGIN
  FOR v_conname IN
    SELECT c.conname
    FROM pg_constraint AS c
    WHERE c.conrelid = 'public.registration_fields'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%field_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.registration_fields DROP CONSTRAINT %I', v_conname);
  END LOOP;

  ALTER TABLE public.registration_fields
    ADD CONSTRAINT registration_fields_field_type_check CHECK (
      field_type IN (
        'short_text',
        'long_text',
        'email',
        'phone',
        'number',
        'dropdown',
        'radio',
        'checkbox',
        'date',
        'file'
      )
    );

  FOR v_conname IN
    SELECT c.conname
    FROM pg_constraint AS c
    WHERE c.conrelid = 'public.registration_answers'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%field_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.registration_answers DROP CONSTRAINT %I', v_conname);
  END LOOP;

  ALTER TABLE public.registration_answers
    ADD CONSTRAINT registration_answers_field_type_check CHECK (
      field_type IN (
        'short_text',
        'long_text',
        'email',
        'phone',
        'number',
        'dropdown',
        'radio',
        'checkbox',
        'date',
        'file'
      )
    );
END $$;

-- -----------------------------------------------------------------------------
-- 3. PRIVATE PARTICIPANT UPLOAD STORAGE HELPERS & POLICIES
-- Private bucket ID: `niprix-participant-uploads` (`public = false`, 5 MB max,
-- MIME allowlist: application/pdf, image/jpeg, image/png, image/webp).
-- Expected upload path:
--   organizations/{organization_id}/events/{event_id}/registrations/{uuid}/{filename}
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_private.can_visitor_upload_registration_file(object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH raw_ctx AS (
    SELECT
      storage.foldername(object_name) AS folders,
      regexp_split_to_array(object_name, '/') AS path_parts
  ),
  parsed AS (
    SELECT
      raw_ctx.folders,
      raw_ctx.path_parts,
      CASE
        WHEN raw_ctx.folders[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN raw_ctx.folders[2]::uuid
        ELSE NULL
      END AS org_uuid,
      CASE
        WHEN raw_ctx.folders[4] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN raw_ctx.folders[4]::uuid
        ELSE NULL
      END AS event_uuid,
      CASE
        WHEN raw_ctx.folders[6] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN lower(raw_ctx.folders[6])::uuid
        ELSE NULL
      END AS upload_uuid
    FROM raw_ctx
    WHERE object_name IS NOT NULL
      AND btrim(object_name) <> ''
      AND char_length(object_name) <= 500
      AND object_name !~ '\.\.'
      AND object_name !~ '^/'
      AND object_name !~ '//'
      AND object_name !~ '/$'
      AND array_length(raw_ctx.folders, 1) = 6
      AND array_length(raw_ctx.path_parts, 1) = 7
      AND raw_ctx.folders[1] = 'organizations'
      AND raw_ctx.folders[3] = 'events'
      AND raw_ctx.folders[5] = 'registrations'
      AND raw_ctx.path_parts[7] ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$'
  )
  SELECT EXISTS (
    SELECT 1
    FROM parsed
    INNER JOIN public.events AS e
      ON e.id = parsed.event_uuid
    INNER JOIN public.organizations AS o
      ON o.id = e.organization_id
    INNER JOIN public.registration_forms AS rf
      ON rf.event_id = e.id
    INNER JOIN public.registration_rate_limits AS slot
      ON slot.scope_key = 'upload_slot:' || parsed.event_uuid::text || ':' || parsed.upload_uuid::text
    WHERE parsed.org_uuid IS NOT NULL
      AND parsed.event_uuid IS NOT NULL
      AND parsed.upload_uuid IS NOT NULL
      AND e.organization_id = parsed.org_uuid
      AND e.status = 'published'
      AND e.registration_open = true
      AND o.status = 'active'
      AND rf.is_active = true
      AND slot.attempt_count = 1
      AND slot.window_started_at >= now() - interval '15 minutes'
      AND (e.registration_start_at IS NULL OR now() >= e.registration_start_at)
      AND (e.registration_end_at IS NULL OR now() <= e.registration_end_at)
      AND EXISTS (
        SELECT 1
        FROM public.registration_fields AS f
        WHERE f.registration_form_id = rf.id
          AND f.is_enabled = true
          AND f.field_type = 'file'
      )
      AND NOT EXISTS (
        SELECT 1
        FROM storage.objects AS so
        WHERE so.bucket_id = 'niprix-participant-uploads'
          AND (
            so.name = object_name
            OR left(
              so.name,
              char_length(
                'organizations/'
                || parsed.org_uuid::text
                || '/events/'
                || parsed.event_uuid::text
                || '/registrations/'
                || parsed.upload_uuid::text
                || '/'
              )
            ) = (
              'organizations/'
              || parsed.org_uuid::text
              || '/events/'
              || parsed.event_uuid::text
              || '/registrations/'
              || parsed.upload_uuid::text
              || '/'
            )
          )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.reserve_participant_upload_slot(
  p_slug text,
  p_event_id uuid,
  p_requester_fingerprint text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_slug text;
  v_fp text;
  v_event record;
  v_form_id uuid;
  v_occupied bigint;
  v_rate_row record;
  v_user_scope text;
  v_event_scope text;
  v_upload_uuid uuid;
  v_slot_scope text;
BEGIN
  v_slug := btrim(COALESCE(p_slug, ''));
  v_fp := btrim(COALESCE(p_requester_fingerprint, ''));

  IF v_slug = '' OR v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' OR p_event_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'event_not_found', 'error', 'Event not found.');
  END IF;

  IF char_length(v_fp) < 16 OR char_length(v_fp) > 128 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_request', 'error', 'Missing requester upload context.');
  END IF;

  SELECT
    e.id,
    e.organization_id,
    e.status,
    e.registration_open,
    e.max_capacity,
    e.registration_start_at,
    e.registration_end_at
  INTO v_event
  FROM public.events AS e
  INNER JOIN public.organizations AS o
    ON o.id = e.organization_id
  WHERE e.id = p_event_id
    AND e.slug = v_slug
    AND e.status = 'published'
    AND o.status = 'active';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'event_not_available', 'error', 'This event is not accepting participant file uploads.');
  END IF;

  IF NOT v_event.registration_open
    OR (v_event.registration_start_at IS NOT NULL AND now() < v_event.registration_start_at)
    OR (v_event.registration_end_at IS NOT NULL AND now() > v_event.registration_end_at)
  THEN
    RETURN jsonb_build_object('ok', false, 'code', 'registration_closed', 'error', 'Registration is currently closed for this event.');
  END IF;

  SELECT rf.id
  INTO v_form_id
  FROM public.registration_forms AS rf
  WHERE rf.event_id = v_event.id
    AND rf.is_active = true
    AND EXISTS (
      SELECT 1
      FROM public.registration_fields AS f
      WHERE f.registration_form_id = rf.id
        AND f.is_enabled = true
        AND f.field_type = 'file'
    )
  LIMIT 1;

  IF v_form_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'upload_not_configured', 'error', 'File uploads are not enabled on this registration form.');
  END IF;

  SELECT count(*)::bigint
  INTO v_occupied
  FROM public.registrations AS r
  WHERE r.event_id = v_event.id
    AND r.status <> 'cancelled';

  IF v_occupied >= v_event.max_capacity THEN
    RETURN jsonb_build_object('ok', false, 'code', 'event_full', 'error', 'Event capacity is full; file uploads are closed.');
  END IF;

  v_user_scope := 'upload:' || v_event.id::text || ':' || v_fp;
  SELECT rl.scope_key, rl.window_started_at, rl.attempt_count
  INTO v_rate_row
  FROM public.registration_rate_limits AS rl
  WHERE rl.scope_key = v_user_scope
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.registration_rate_limits (scope_key, window_started_at, attempt_count)
    VALUES (v_user_scope, now(), 1)
    ON CONFLICT (scope_key) DO UPDATE
      SET window_started_at = CASE
            WHEN public.registration_rate_limits.window_started_at < now() - interval '15 minutes'
            THEN now()
            ELSE public.registration_rate_limits.window_started_at
          END,
          attempt_count = CASE
            WHEN public.registration_rate_limits.window_started_at < now() - interval '15 minutes'
            THEN 1
            ELSE public.registration_rate_limits.attempt_count + 1
          END
    RETURNING window_started_at, attempt_count INTO v_rate_row;

    IF v_rate_row.attempt_count > 10 THEN
      RETURN jsonb_build_object('ok', false, 'code', 'rate_limited', 'error', 'Too many file uploads from this network. Please wait 15 minutes and retry.');
    END IF;
  ELSIF v_rate_row.window_started_at < now() - interval '15 minutes' THEN
    UPDATE public.registration_rate_limits
    SET window_started_at = now(), attempt_count = 1
    WHERE scope_key = v_user_scope;
  ELSIF v_rate_row.attempt_count >= 10 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'rate_limited', 'error', 'Too many file uploads from this network. Please wait 15 minutes and retry.');
  ELSE
    UPDATE public.registration_rate_limits
    SET attempt_count = attempt_count + 1
    WHERE scope_key = v_user_scope;
  END IF;

  v_event_scope := 'upload_ev:' || v_event.id::text;
  SELECT rl.scope_key, rl.window_started_at, rl.attempt_count
  INTO v_rate_row
  FROM public.registration_rate_limits AS rl
  WHERE rl.scope_key = v_event_scope
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.registration_rate_limits (scope_key, window_started_at, attempt_count)
    VALUES (v_event_scope, now(), 1)
    ON CONFLICT (scope_key) DO UPDATE
      SET window_started_at = CASE
            WHEN public.registration_rate_limits.window_started_at < now() - interval '1 hour'
            THEN now()
            ELSE public.registration_rate_limits.window_started_at
          END,
          attempt_count = CASE
            WHEN public.registration_rate_limits.window_started_at < now() - interval '1 hour'
            THEN 1
            ELSE public.registration_rate_limits.attempt_count + 1
          END
    RETURNING window_started_at, attempt_count INTO v_rate_row;

    IF v_rate_row.attempt_count > 250 THEN
      RETURN jsonb_build_object('ok', false, 'code', 'rate_limited', 'error', 'Upload service is busy for this event. Please retry shortly.');
    END IF;
  ELSIF v_rate_row.window_started_at < now() - interval '1 hour' THEN
    UPDATE public.registration_rate_limits
    SET window_started_at = now(), attempt_count = 1
    WHERE scope_key = v_event_scope;
  ELSIF v_rate_row.attempt_count >= 250 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'rate_limited', 'error', 'Upload service is busy for this event. Please retry shortly.');
  ELSE
    UPDATE public.registration_rate_limits
    SET attempt_count = attempt_count + 1
    WHERE scope_key = v_event_scope;
  END IF;

  DELETE FROM public.registration_rate_limits
  WHERE scope_key LIKE ('upload_slot:' || v_event.id::text || ':%')
    AND window_started_at < now() - interval '24 hours';

  v_upload_uuid := gen_random_uuid();
  v_slot_scope := 'upload_slot:' || v_event.id::text || ':' || v_upload_uuid::text;

  INSERT INTO public.registration_rate_limits (scope_key, window_started_at, attempt_count)
  VALUES (v_slot_scope, now(), 1);

  RETURN jsonb_build_object(
    'ok', true,
    'upload_uuid', v_upload_uuid::text,
    'organization_id', v_event.organization_id::text,
    'event_id', v_event.id::text,
    'expires_in_seconds', 900
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_participant_upload_slot(text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_participant_upload_slot(text, uuid, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION app_private.is_owned_participant_upload_path(object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH ctx AS (
    SELECT
      app_private.current_organization_id() AS active_org_id,
      storage.foldername(object_name) AS folders
  )
  SELECT EXISTS (
    SELECT 1
    FROM ctx
    WHERE object_name IS NOT NULL
      AND btrim(object_name) <> ''
      AND object_name !~ '\.\.'
      AND object_name !~ '/$'
      AND ctx.active_org_id IS NOT NULL
      AND array_length(ctx.folders, 1) = 6
      AND ctx.folders[1] = 'organizations'
      AND ctx.folders[2] = ctx.active_org_id::text
      AND ctx.folders[3] = 'events'
      AND ctx.folders[5] = 'registrations'
      AND CASE
        WHEN ctx.folders[4] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        THEN EXISTS (
          SELECT 1
          FROM public.events AS e
          WHERE e.id = ctx.folders[4]::uuid
            AND e.organization_id = ctx.active_org_id
        )
        ELSE false
      END
  );
$$;

REVOKE ALL ON FUNCTION app_private.can_visitor_upload_registration_file(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.can_visitor_upload_registration_file(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION app_private.is_owned_participant_upload_path(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_owned_participant_upload_path(text) TO authenticated;

DROP POLICY IF EXISTS niprix_participant_uploads_visitor_insert ON storage.objects;
CREATE POLICY niprix_participant_uploads_visitor_insert
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'niprix-participant-uploads'
    AND app_private.can_visitor_upload_registration_file(name)
  );

DROP POLICY IF EXISTS niprix_participant_uploads_owner_select ON storage.objects;
CREATE POLICY niprix_participant_uploads_owner_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'niprix-participant-uploads'
    AND app_private.is_owned_participant_upload_path(name)
  );

DROP POLICY IF EXISTS niprix_participant_uploads_owner_delete ON storage.objects;
CREATE POLICY niprix_participant_uploads_owner_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'niprix-participant-uploads'
    AND app_private.is_owned_participant_upload_path(name)
  );

-- -----------------------------------------------------------------------------
-- 4. UNIQUE PARTIAL INDEX PREVENTING FILE PATH REUSE ACROSS REGISTRATIONS
-- -----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS registration_answers_unique_file_path_idx
  ON public.registration_answers ((answer ->> 'path'))
  WHERE field_type = 'file'
    AND jsonb_typeof(answer) = 'object'
    AND (answer ->> 'path') IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 5. UPDATE SUBMIT_PUBLIC_REGISTRATION RPC WITH FILE VERIFICATION & SAFE NUMBERS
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
  v_phone_digits text;
  v_parsed_num double precision;
  v_rule_min_len integer;
  v_rule_max_len integer;
  v_rule_min double precision;
  v_rule_max double precision;
  v_parsed_date date;
  v_file_path text;
  v_file_name text;
  v_file_mime text;
  v_file_size bigint;
  v_size_num numeric;
  v_max_mb_num numeric;
  v_storage_obj record;
  v_storage_size_num numeric;
  v_storage_size bigint;
  v_storage_mime text;
  v_path_parts text[];
  v_upload_slot_scope text;
  v_slot_row record;
  v_used_file_paths text[] := ARRAY[]::text[];
  v_consumed_slot_scopes text[] := ARRAY[]::text[];
  v_expected_prefix text;
  v_max_file_bytes bigint;
  v_allowed_mime boolean;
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

  -- 1. Lock the event row first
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

  -- 5. Lock ticket category second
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

  -- 6. Authoritative seat occupancy counts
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

  -- 7. Verify active registration form & validate answers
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

  v_expected_prefix := 'organizations/' || v_event.organization_id::text || '/events/' || v_event.id::text || '/registrations/';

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
    v_answer_val := COALESCE(v_submitted_map -> v_field.id::text, 'null'::jsonb);

    IF v_field.field_type = 'checkbox' THEN
      IF v_answer_val = 'null'::jsonb THEN
        v_answer_val := '[]'::jsonb;
      END IF;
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
    ELSIF v_field.field_type = 'file' THEN
      IF v_answer_val = 'null'::jsonb OR (jsonb_typeof(v_answer_val) = 'string' AND btrim(v_answer_val #>> '{}') = '') THEN
        IF v_field.is_required THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('%s file upload is required.', v_field.label));
        END IF;
      ELSE
        IF jsonb_typeof(v_answer_val) <> 'object' THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Invalid file reference for %s.', v_field.label));
        END IF;
        v_file_path := btrim(COALESCE(v_answer_val ->> 'path', ''));
        v_file_name := btrim(COALESCE(v_answer_val ->> 'fileName', ''));
        v_file_mime := lower(btrim(COALESCE(v_answer_val ->> 'mimeType', '')));

        IF NOT (v_answer_val ? 'sizeBytes') OR jsonb_typeof(v_answer_val -> 'sizeBytes') <> 'number' THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Invalid file size metadata for %s.', v_field.label));
        END IF;

        BEGIN
          v_size_num := (v_answer_val ->> 'sizeBytes')::numeric;
        EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Invalid file size value for %s.', v_field.label));
        END;

        IF v_size_num IS NULL OR v_size_num <> trunc(v_size_num) OR v_size_num < 1 OR v_size_num > 5242880 THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('File size for %s must be a positive whole byte count up to 5 MB.', v_field.label));
        END IF;
        v_file_size := v_size_num::bigint;

        IF v_file_path = ''
          OR char_length(v_file_path) > 500
          OR v_file_path ~ '\.\.'
          OR v_file_path ~ '^/'
          OR v_file_path ~ '//'
          OR v_file_path ~ '/$'
          OR left(v_file_path, char_length(v_expected_prefix)) <> v_expected_prefix
        THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Uploaded file path for %s does not belong to this event.', v_field.label));
        END IF;

        v_path_parts := regexp_split_to_array(v_file_path, '/');
        IF array_length(v_path_parts, 1) <> 7
          OR NOT (v_path_parts[6] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
          OR NOT (v_path_parts[7] ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$')
        THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Uploaded file path format for %s is invalid.', v_field.label));
        END IF;

        IF v_file_name = '' OR char_length(v_file_name) > 200 THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Uploaded file name for %s is invalid.', v_field.label));
        END IF;
        IF v_file_mime NOT IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp') THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Unsupported file format for %s.', v_field.label));
        END IF;
        IF jsonb_typeof(v_field.validation_rules -> 'allowedFileTypes') = 'array' AND jsonb_array_length(v_field.validation_rules -> 'allowedFileTypes') > 0 THEN
          SELECT EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(v_field.validation_rules -> 'allowedFileTypes') AS t WHERE lower(t) = v_file_mime
          ) INTO v_allowed_mime;
          IF NOT v_allowed_mime THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('File type %s is not permitted for %s.', v_file_mime, v_field.label));
          END IF;
        END IF;

        v_max_file_bytes := 5242880;
        IF (v_field.validation_rules ? 'maxFileSizeMb') AND jsonb_typeof(v_field.validation_rules -> 'maxFileSizeMb') <> 'null' THEN
          IF jsonb_typeof(v_field.validation_rules -> 'maxFileSizeMb') <> 'number' THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Invalid file size limit configuration for %s.', v_field.label));
          END IF;
          BEGIN
            v_max_mb_num := (v_field.validation_rules ->> 'maxFileSizeMb')::numeric;
          EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Invalid file size limit configuration for %s.', v_field.label));
          END;
          IF v_max_mb_num IS NULL OR v_max_mb_num <> trunc(v_max_mb_num) OR v_max_mb_num < 1 OR v_max_mb_num > 5 THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('File size limit configuration for %s must be an integer between 1 and 5 MB.', v_field.label));
          END IF;
          v_max_file_bytes := LEAST(5242880, GREATEST(1048576, v_max_mb_num::bigint * 1048576));
        END IF;

        IF v_file_size <= 0 OR v_file_size > v_max_file_bytes THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('File size for %s exceeds the permitted limit.', v_field.label));
        END IF;

        IF v_file_path = ANY(v_used_file_paths) THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('The same uploaded file cannot be attached twice (%s).', v_field.label));
        END IF;
        v_used_file_paths := array_append(v_used_file_paths, v_file_path);

        -- Authoritative check against Supabase Storage object record
        SELECT so.id, so.metadata
        INTO v_storage_obj
        FROM storage.objects AS so
        WHERE so.bucket_id = 'niprix-participant-uploads'
          AND so.name = v_file_path
        LIMIT 1;

        IF NOT FOUND THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Uploaded file for %s was not found in secure storage. Please upload again.', v_field.label));
        END IF;

        IF v_storage_obj.metadata IS NOT NULL AND (v_storage_obj.metadata ? 'size') THEN
          BEGIN
            v_storage_size_num := (v_storage_obj.metadata ->> 'size')::numeric;
          EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Stored file metadata size for %s is invalid.', v_field.label));
          END;
          IF v_storage_size_num IS NULL OR v_storage_size_num <> trunc(v_storage_size_num) OR v_storage_size_num < 1 OR v_storage_size_num > v_max_file_bytes THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Stored file for %s exceeds the permitted size limit.', v_field.label));
          END IF;
          v_storage_size := v_storage_size_num::bigint;
          IF v_storage_size <> v_file_size THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('File size mismatch detected for %s. Please re-upload your file.', v_field.label));
          END IF;
        END IF;

        IF v_storage_obj.metadata IS NOT NULL AND (v_storage_obj.metadata ? 'mimetype') THEN
          v_storage_mime := lower(btrim(COALESCE(v_storage_obj.metadata ->> 'mimetype', '')));
          IF v_storage_mime <> '' AND (
            v_storage_mime <> v_file_mime
            OR v_storage_mime NOT IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
          ) THEN
            RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Stored file format does not match the declared MIME type for %s.', v_field.label));
          END IF;
        END IF;

        -- Prevent file reuse across existing registrations
        IF EXISTS (
          SELECT 1
          FROM public.registration_answers AS ra
          WHERE ra.field_type = 'file'
            AND jsonb_typeof(ra.answer) = 'object'
            AND (ra.answer ->> 'path') = v_file_path
        ) THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('The uploaded file for %s has already been attached to an existing registration.', v_field.label));
        END IF;

        -- Verify single-use upload slot has not already been consumed
        v_upload_slot_scope := 'upload_slot:' || v_event.id::text || ':' || lower(v_path_parts[6]);
        SELECT rl.scope_key, rl.window_started_at, rl.attempt_count
        INTO v_slot_row
        FROM public.registration_rate_limits AS rl
        WHERE rl.scope_key = v_upload_slot_scope
        FOR UPDATE;

        IF NOT FOUND OR v_slot_row.attempt_count <> 1 OR v_slot_row.window_started_at < now() - interval '2 hours' THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('Upload session for %s has expired or already been used. Please re-upload your file.', v_field.label));
        END IF;

        v_consumed_slot_scopes := array_append(v_consumed_slot_scopes, v_upload_slot_scope);
      END IF;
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

  -- 8. Generate CSPRNG confirmation token & unique registration ID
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

  -- 9. Persist answer snapshots (preserving structured file JSONB or normalized strings)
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
      WHEN f.field_type = 'file' THEN COALESCE(v_submitted_map -> f.id::text, 'null'::jsonb)
      ELSE to_jsonb(btrim(COALESCE((v_submitted_map -> f.id::text) #>> '{}', '')))
    END
  FROM public.registration_fields AS f
  WHERE f.id = ANY(v_allowed_ids)
  ORDER BY f.sort_order ASC, f.created_at ASC;

  -- Mark reserved upload slots as consumed so they cannot be reused
  IF array_length(v_consumed_slot_scopes, 1) IS NOT NULL THEN
    UPDATE public.registration_rate_limits
    SET attempt_count = 2
    WHERE scope_key = ANY(v_consumed_slot_scopes);
  END IF;

  -- 10. Create email delivery outbox record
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
  'Atomically creates a participant registration with file-upload storage verification and single-use slot enforcement. [migration:20261211000800]';

COMMIT;
