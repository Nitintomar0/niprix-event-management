-- =============================================================================
-- NIPRIX Event Management — Platform Admin Panel, Moderation, Reporting & Audit Log
-- Migration: 20261211000900_platform_admin_moderation_audit.sql
--
-- Scope:
--   1. Adds `moderation_status`, `moderation_reason`, `moderated_at`, `moderated_by_user_id`
--      to `public.events` with trigger protection preventing organization owners from
--      self-restoring a taken-down event.
--   2. Creates `public.platform_admins` (no public signup; manually provisioned via SQL).
--   3. Creates `public.organization_status_history`, `public.event_moderation_logs`,
--      `public.event_reports`, and `public.admin_audit_logs`.
--   4. Updates public event policies, `get_public_event_ticket_summary`,
--      `can_visitor_upload_registration_file`, `reserve_participant_upload_slot`, and
--      `submit_public_registration` so taken-down events are immediately blocked publicly
--      while preserving confirmation-pass reads for already-registered attendees.
--   5. Adds hardened SECURITY DEFINER RPCs for admin operations & rate-limited public event reports.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_existing_desc text;
BEGIN
  IF to_regclass('public.events') IS NULL
    OR to_regclass('public.organizations') IS NULL
    OR to_regclass('public.registration_rate_limits') IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'events'
        AND column_name = 'gallery_paths'
    )
    OR NOT EXISTS (
      SELECT 1
      FROM pg_proc AS p
      INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname = 'get_public_event_ticket_summary'
    )
    OR NOT EXISTS (
      SELECT 1
      FROM pg_proc AS p
      INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname = 'reserve_participant_upload_slot'
    )
    OR NOT EXISTS (
      SELECT 1
      FROM pg_proc AS p
      INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'app_private'
        AND p.proname = 'can_visitor_upload_registration_file'
    )
  THEN
    RAISE EXCEPTION 'Migration 20261211000900 requires migrations 20261210000500 through 20261211000800 to be applied first.';
  END IF;

  SELECT pg_catalog.obj_description(p.oid, 'pg_proc')
  INTO v_existing_desc
  FROM pg_proc AS p
  INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'submit_public_registration'
  LIMIT 1;

  IF NOT (COALESCE(v_existing_desc, '') ~ '\[migration:(20261211000800|20261211000900)\]') THEN
    RAISE EXCEPTION 'Migration 20261211000900 requires 20261211000800_bonus_media_templates_uploads.sql to be applied first.';
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 1. PLATFORM ADMINS TABLE & HELPER
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (char_length(btrim(email)) > 0),
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.platform_admins FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.platform_admins TO authenticated;

DROP POLICY IF EXISTS platform_admins_self_select ON public.platform_admins;
CREATE POLICY platform_admins_self_select
  ON public.platform_admins
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) AND is_active = true);

CREATE OR REPLACE FUNCTION app_private.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins AS pa
    WHERE pa.user_id = (SELECT auth.uid())
      AND pa.is_active = true
  );
$$;

REVOKE ALL ON FUNCTION app_private.is_platform_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_platform_admin() TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. EVENT MODERATION COLUMNS & PROTECTION TRIGGER
-- -----------------------------------------------------------------------------
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'approved'
    CHECK (moderation_status IN ('approved', 'taken_down')),
  ADD COLUMN IF NOT EXISTS moderation_reason text,
  ADD COLUMN IF NOT EXISTS moderated_at timestamptz,
  ADD COLUMN IF NOT EXISTS moderated_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION app_private.protect_event_moderation_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_admin_rpc boolean;
  v_is_direct_superuser boolean;
  v_mod_changed boolean;
  v_reopen_taken_down boolean;
BEGIN
  v_mod_changed := (
    NEW.moderation_status IS DISTINCT FROM OLD.moderation_status
    OR NEW.moderation_reason IS DISTINCT FROM OLD.moderation_reason
    OR NEW.moderated_at IS DISTINCT FROM OLD.moderated_at
    OR NEW.moderated_by_user_id IS DISTINCT FROM OLD.moderated_by_user_id
  );

  v_reopen_taken_down := (
    OLD.moderation_status = 'taken_down'
    AND NEW.registration_open IS DISTINCT FROM OLD.registration_open
    AND NEW.registration_open = true
  );

  IF NOT v_mod_changed AND NOT v_reopen_taken_down THEN
    RETURN NEW;
  END IF;

  v_is_admin_rpc := (
    current_setting('app.admin_rpc', true) = 'true'
    AND app_private.is_platform_admin()
  );

  v_is_direct_superuser := (
    session_user IN ('postgres', 'supabase_admin')
    AND COALESCE(NULLIF(current_setting('role', true), ''), session_user) IN ('none', 'postgres', 'supabase_admin')
    AND NULLIF(current_setting('request.jwt.claims', true), '') IS NULL
    AND NULLIF(current_setting('request.jwt.claim.role', true), '') IS NULL
    AND NULLIF(current_setting('request.jwt.claim.sub', true), '') IS NULL
  );

  IF NOT v_is_admin_rpc AND NOT v_is_direct_superuser THEN
    RAISE EXCEPTION 'Platform moderation metadata and taken-down registration controls can only be modified by authorized platform administrators.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_private.protect_event_moderation_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_events_protect_moderation_columns ON public.events;
CREATE TRIGGER trg_events_protect_moderation_columns
  BEFORE UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION app_private.protect_event_moderation_columns();

-- Refresh public SELECT policy on events to require moderation_status = 'approved'
DROP POLICY IF EXISTS events_public_select_published ON public.events;
CREATE POLICY events_public_select_published
  ON public.events
  FOR SELECT
  TO anon, authenticated
  USING (
    status = 'published'
    AND moderation_status = 'approved'
    AND app_private.is_organization_active(organization_id)
  );

-- -----------------------------------------------------------------------------
-- 3. MODERATION, REPORTING & AUDIT LOG TABLES
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organization_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  previous_status text NOT NULL CHECK (previous_status IN ('active', 'inactive', 'suspended')),
  new_status text NOT NULL CHECK (new_status IN ('active', 'inactive', 'suspended')),
  reason text NOT NULL CHECK (char_length(btrim(reason)) > 0),
  acted_by_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_org_status_history_org
  ON public.organization_status_history (organization_id, created_at DESC);

ALTER TABLE public.organization_status_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.organization_status_history FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.organization_status_history TO authenticated;

DROP POLICY IF EXISTS org_status_history_admin_select ON public.organization_status_history;
CREATE POLICY org_status_history_admin_select
  ON public.organization_status_history
  FOR SELECT
  TO authenticated
  USING (app_private.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.event_moderation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('take_down', 'restore')),
  reason text NOT NULL CHECK (char_length(btrim(reason)) > 0),
  acted_by_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_moderation_logs_event
  ON public.event_moderation_logs (event_id, created_at DESC);

ALTER TABLE public.event_moderation_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.event_moderation_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.event_moderation_logs TO authenticated;

DROP POLICY IF EXISTS event_moderation_logs_admin_select ON public.event_moderation_logs;
CREATE POLICY event_moderation_logs_admin_select
  ON public.event_moderation_logs
  FOR SELECT
  TO authenticated
  USING (app_private.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.event_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 160),
  description text,
  requester_fingerprint text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved', 'dismissed')),
  moderation_notes text,
  reviewed_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_reports_status_created
  ON public.event_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_reports_event
  ON public.event_reports (event_id, created_at DESC);

ALTER TABLE public.event_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.event_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.event_reports TO authenticated;

DROP POLICY IF EXISTS event_reports_admin_select ON public.event_reports;
CREATE POLICY event_reports_admin_select
  ON public.event_reports
  FOR SELECT
  TO authenticated
  USING (app_private.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  actor_email text NOT NULL,
  action text NOT NULL CHECK (char_length(btrim(action)) > 0),
  target_type text NOT NULL CHECK (target_type IN ('organization', 'event', 'event_report', 'platform')),
  target_id text NOT NULL,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created
  ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_audit_logs TO authenticated;

DROP POLICY IF EXISTS admin_audit_logs_admin_select ON public.admin_audit_logs;
CREATE POLICY admin_audit_logs_admin_select
  ON public.admin_audit_logs
  FOR SELECT
  TO authenticated
  USING (app_private.is_platform_admin());

-- Allow verified active platform admins to inspect global orgs, events, and registrations
DROP POLICY IF EXISTS organizations_admin_select ON public.organizations;
CREATE POLICY organizations_admin_select
  ON public.organizations
  FOR SELECT
  TO authenticated
  USING (app_private.is_platform_admin());

DROP POLICY IF EXISTS events_admin_select ON public.events;
CREATE POLICY events_admin_select
  ON public.events
  FOR SELECT
  TO authenticated
  USING (app_private.is_platform_admin());

DROP POLICY IF EXISTS registrations_admin_select ON public.registrations;
CREATE POLICY registrations_admin_select
  ON public.registrations
  FOR SELECT
  TO authenticated
  USING (app_private.is_platform_admin());

-- -----------------------------------------------------------------------------
-- 4. KEEP PUBLIC AVAILABILITY RPC SYNCHRONIZED WITH MODERATION_STATUS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_event_ticket_summary(target_slug text)
RETURNS TABLE (
  event_id uuid,
  organization_name text,
  organization_logo_path text,
  event_non_cancelled_registrations bigint,
  category_id uuid,
  category_name text,
  category_description text,
  category_quantity integer,
  category_sort_order integer,
  category_registration_start_at timestamptz,
  category_registration_end_at timestamptz,
  category_active_registrations bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_slug text;
BEGIN
  v_slug := btrim(COALESCE(target_slug, ''));

  IF v_slug = '' OR v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    e.id AS event_id,
    o.organization_name,
    o.logo_path AS organization_logo_path,
    (
      SELECT COUNT(*)::bigint
      FROM public.registrations AS r_ev
      WHERE r_ev.event_id = e.id
        AND r_ev.status <> 'cancelled'
    ) AS event_non_cancelled_registrations,
    tc.id AS category_id,
    tc.name AS category_name,
    tc.description AS category_description,
    tc.quantity AS category_quantity,
    tc.sort_order AS category_sort_order,
    tc.registration_start_at AS category_registration_start_at,
    tc.registration_end_at AS category_registration_end_at,
    CASE
      WHEN tc.id IS NULL THEN 0::bigint
      ELSE (
        SELECT COUNT(*)::bigint
        FROM public.registrations AS r_cat
        WHERE r_cat.event_id = e.id
          AND r_cat.ticket_category_id = tc.id
          AND r_cat.status <> 'cancelled'
      )
    END AS category_active_registrations
  FROM public.events AS e
  INNER JOIN public.organizations AS o
    ON o.id = e.organization_id
  LEFT JOIN public.ticket_categories AS tc
    ON tc.event_id = e.id
    AND tc.is_active = true
  WHERE e.slug = v_slug
    AND e.status = 'published'
    AND e.moderation_status = 'approved'
    AND o.status = 'active'
  ORDER BY tc.sort_order ASC NULLS LAST, tc.created_at ASC NULLS LAST;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_event_ticket_summary(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_event_ticket_summary(text) TO anon, authenticated;

COMMENT ON FUNCTION public.get_public_event_ticket_summary(text) IS
  'Returns non-PII aggregate ticket counts and active public categories for a published, moderation-approved event owned by an active organization. [migration:20261211000900]';

-- Keep Storage visitor upload policy & slot reservation aligned with moderation_status = 'approved'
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
      AND e.moderation_status = 'approved'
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

REVOKE ALL ON FUNCTION app_private.can_visitor_upload_registration_file(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.can_visitor_upload_registration_file(text) TO anon, authenticated;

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
    e.moderation_status,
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

  IF v_event.moderation_status <> 'approved' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'event_taken_down', 'error', 'This event has been removed by platform moderation and is not accepting uploads.');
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

COMMENT ON FUNCTION public.reserve_participant_upload_slot(text, uuid, text) IS
  'Reserves a short-lived, rate-limited single-use upload folder UUID for an open, moderation-approved public event. [migration:20261211000900]';

-- Enforce moderation_status = 'approved' inside submit_public_registration while preserving
-- all 000700/000800 field validation, storage.objects verification, and single-use upload slots.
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
    e.moderation_status,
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

  IF v_event.moderation_status <> 'approved' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'event_taken_down', 'error', 'This event has been removed by platform moderation and is not accepting registrations.');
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

        IF EXISTS (
          SELECT 1
          FROM public.registration_answers AS ra
          WHERE ra.field_type = 'file'
            AND jsonb_typeof(ra.answer) = 'object'
            AND (ra.answer ->> 'path') = v_file_path
        ) THEN
          RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', format('The uploaded file for %s has already been attached to an existing registration.', v_field.label));
        END IF;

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
  'Atomically creates a participant registration on moderation-approved published events with verified storage objects and single-use slots. [migration:20261211000900]';

-- Preserve explicit least-privilege EXECUTE grants on get_public_registration_confirmation
-- (Existing registered attendees continue to view their zero-PII pass via valid 32-64 hex confirmation_token.)
REVOKE ALL ON FUNCTION public.get_public_registration_confirmation(text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_registration_confirmation(text, text)
  TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. SECURITY DEFINER RPCS: PUBLIC EVENT REPORT & ADMIN ACTIONS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_public_event_report(
  p_slug text,
  p_reason text,
  p_description text DEFAULT NULL,
  p_requester_fingerprint text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_slug text;
  v_reason text;
  v_desc text;
  v_event record;
  v_rate_scope text;
  v_rate_row record;
  v_report_id uuid;
BEGIN
  v_slug := btrim(COALESCE(p_slug, ''));
  v_reason := btrim(COALESCE(p_reason, ''));
  v_desc := NULLIF(btrim(COALESCE(p_description, '')), '');

  IF v_slug = '' OR v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_found', 'error', 'Event not found.');
  END IF;

  IF char_length(v_reason) < 3 OR char_length(v_reason) > 160 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Select a valid report reason.');
  END IF;

  IF v_desc IS NOT NULL AND char_length(v_desc) > 1000 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Report description must be 1000 characters or fewer.');
  END IF;

  SELECT e.id
  INTO v_event
  FROM public.events AS e
  INNER JOIN public.organizations AS o ON o.id = e.organization_id
  WHERE e.slug = v_slug
    AND e.status = 'published'
    AND e.moderation_status = 'approved'
    AND o.status = 'active';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_found', 'error', 'Event not found or unavailable.');
  END IF;

  IF p_requester_fingerprint IS NOT NULL AND char_length(btrim(p_requester_fingerprint)) BETWEEN 16 AND 128 THEN
    v_rate_scope := 'report:' || v_event.id::text || ':' || btrim(p_requester_fingerprint);

    SELECT rl.scope_key, rl.window_started_at, rl.attempt_count
    INTO v_rate_row
    FROM public.registration_rate_limits AS rl
    WHERE rl.scope_key = v_rate_scope
    FOR UPDATE;

    IF NOT FOUND THEN
      INSERT INTO public.registration_rate_limits (scope_key, window_started_at, attempt_count)
      VALUES (v_rate_scope, now(), 1);
    ELSIF now() - v_rate_row.window_started_at > interval '30 minutes' THEN
      UPDATE public.registration_rate_limits
      SET window_started_at = now(), attempt_count = 1
      WHERE scope_key = v_rate_scope;
    ELSIF v_rate_row.attempt_count >= 5 THEN
      RETURN jsonb_build_object('ok', false, 'code', 'rate_limited', 'error', 'Report limit reached. Please wait before submitting another report.');
    ELSE
      UPDATE public.registration_rate_limits
      SET attempt_count = attempt_count + 1
      WHERE scope_key = v_rate_scope;
    END IF;
  END IF;

  INSERT INTO public.event_reports (
    event_id,
    reason,
    description,
    requester_fingerprint,
    status
  )
  VALUES (
    v_event.id,
    v_reason,
    v_desc,
    NULLIF(btrim(COALESCE(p_requester_fingerprint, '')), ''),
    'open'
  )
  RETURNING id INTO v_report_id;

  RETURN jsonb_build_object('ok', true, 'report_id', v_report_id);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_event_report(text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_public_event_report(text, text, text, text) TO anon, authenticated;

-- Admin: Activate / Suspend organization atomically with history + audit log
CREATE OR REPLACE FUNCTION public.admin_set_organization_status(
  p_organization_id uuid,
  p_new_status text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin record;
  v_org record;
  v_reason text;
BEGIN
  SELECT pa.user_id, pa.email
  INTO v_admin
  FROM public.platform_admins AS pa
  WHERE pa.user_id = (SELECT auth.uid())
    AND pa.is_active = true;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'forbidden', 'error', 'Platform administrator privileges required.');
  END IF;

  IF p_new_status NOT IN ('active', 'inactive', 'suspended') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Invalid organization status.');
  END IF;

  v_reason := btrim(COALESCE(p_reason, ''));
  IF char_length(v_reason) < 3 OR char_length(v_reason) > 500 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Provide a brief reason (3–500 characters).');
  END IF;

  SELECT o.id, o.organization_name, o.status
  INTO v_org
  FROM public.organizations AS o
  WHERE o.id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_found', 'error', 'Organization not found.');
  END IF;

  UPDATE public.organizations
  SET status = p_new_status
  WHERE id = v_org.id;

  INSERT INTO public.organization_status_history (
    organization_id,
    previous_status,
    new_status,
    reason,
    acted_by_user_id
  )
  VALUES (
    v_org.id,
    v_org.status,
    p_new_status,
    v_reason,
    v_admin.user_id
  );

  INSERT INTO public.admin_audit_logs (
    actor_user_id,
    actor_email,
    action,
    target_type,
    target_id,
    reason,
    metadata
  )
  VALUES (
    v_admin.user_id,
    v_admin.email,
    'organization_status_' || p_new_status,
    'organization',
    v_org.id::text,
    v_reason,
    jsonb_build_object('organization_name', v_org.organization_name, 'previous_status', v_org.status, 'new_status', p_new_status)
  );

  RETURN jsonb_build_object('ok', true, 'organization_id', v_org.id, 'status', p_new_status);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_organization_status(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_organization_status(uuid, text, text) TO authenticated;

-- Admin: Take down or restore event atomically with moderation log + audit log
CREATE OR REPLACE FUNCTION public.admin_moderate_event(
  p_event_id uuid,
  p_action text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin record;
  v_event record;
  v_reason text;
  v_next_mod_status text;
BEGIN
  SELECT pa.user_id, pa.email
  INTO v_admin
  FROM public.platform_admins AS pa
  WHERE pa.user_id = (SELECT auth.uid())
    AND pa.is_active = true;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'forbidden', 'error', 'Platform administrator privileges required.');
  END IF;

  IF p_action NOT IN ('take_down', 'restore') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Invalid moderation action.');
  END IF;

  v_reason := btrim(COALESCE(p_reason, ''));
  IF char_length(v_reason) < 3 OR char_length(v_reason) > 500 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Provide a moderation reason (3–500 characters).');
  END IF;

  SELECT e.id, e.name, e.slug, e.moderation_status
  INTO v_event
  FROM public.events AS e
  WHERE e.id = p_event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_found', 'error', 'Event not found.');
  END IF;

  v_next_mod_status := CASE WHEN p_action = 'take_down' THEN 'taken_down' ELSE 'approved' END;

  PERFORM set_config('app.admin_rpc', 'true', true);

  UPDATE public.events
  SET
    moderation_status = v_next_mod_status,
    moderation_reason = CASE WHEN p_action = 'take_down' THEN v_reason ELSE NULL END,
    moderated_at = now(),
    moderated_by_user_id = v_admin.user_id,
    registration_open = CASE WHEN p_action = 'take_down' THEN false ELSE registration_open END
  WHERE id = v_event.id;

  PERFORM set_config('app.admin_rpc', '', true);

  INSERT INTO public.event_moderation_logs (
    event_id,
    action,
    reason,
    acted_by_user_id
  )
  VALUES (
    v_event.id,
    p_action,
    v_reason,
    v_admin.user_id
  );

  INSERT INTO public.admin_audit_logs (
    actor_user_id,
    actor_email,
    action,
    target_type,
    target_id,
    reason,
    metadata
  )
  VALUES (
    v_admin.user_id,
    v_admin.email,
    'event_' || p_action,
    'event',
    v_event.id::text,
    v_reason,
    jsonb_build_object('event_name', v_event.name, 'slug', v_event.slug, 'moderation_status', v_next_mod_status)
  );

  RETURN jsonb_build_object('ok', true, 'event_id', v_event.id, 'moderation_status', v_next_mod_status);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_moderate_event(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_moderate_event(uuid, text, text) TO authenticated;

-- Admin: Review / resolve / dismiss report atomically with audit log
CREATE OR REPLACE FUNCTION public.admin_review_event_report(
  p_report_id uuid,
  p_status text,
  p_notes text DEFAULT NULL,
  p_take_down_event boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin record;
  v_report record;
  v_notes text;
  v_takedown_reason text;
  v_takedown_res jsonb;
  v_did_take_down boolean := false;
BEGIN
  SELECT pa.user_id, pa.email
  INTO v_admin
  FROM public.platform_admins AS pa
  WHERE pa.user_id = (SELECT auth.uid())
    AND pa.is_active = true;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'forbidden', 'error', 'Platform administrator privileges required.');
  END IF;

  IF p_status NOT IN ('reviewed', 'resolved', 'dismissed') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Invalid report status.');
  END IF;

  IF p_take_down_event AND p_status <> 'resolved' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Taking down an event during report review requires setting status to resolved.');
  END IF;

  v_notes := NULLIF(btrim(COALESCE(p_notes, '')), '');
  IF v_notes IS NOT NULL AND char_length(v_notes) > 500 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Moderation notes must be 500 characters or fewer.');
  END IF;

  SELECT r.id, r.event_id, r.reason
  INTO v_report
  FROM public.event_reports AS r
  WHERE r.id = p_report_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_found', 'error', 'Report not found.');
  END IF;

  IF p_take_down_event THEN
    v_takedown_reason := btrim(COALESCE(v_notes, 'Taken down after report review: ' || v_report.reason));
    IF char_length(v_takedown_reason) < 3 OR char_length(v_takedown_reason) > 500 THEN
      RETURN jsonb_build_object('ok', false, 'code', 'validation_error', 'error', 'Provide a takedown reason or moderation note between 3 and 500 characters.');
    END IF;
  END IF;

  BEGIN
    UPDATE public.event_reports
    SET
      status = p_status,
      moderation_notes = v_notes,
      reviewed_by_user_id = v_admin.user_id,
      reviewed_at = now()
    WHERE id = v_report.id;

    IF p_take_down_event THEN
      v_takedown_res := public.admin_moderate_event(
        v_report.event_id,
        'take_down',
        v_takedown_reason
      );

      IF NOT COALESCE((v_takedown_res ->> 'ok')::boolean, false) THEN
        RAISE EXCEPTION 'admin_moderate_event_failed';
      END IF;

      v_did_take_down := true;
    END IF;

    INSERT INTO public.admin_audit_logs (
      actor_user_id,
      actor_email,
      action,
      target_type,
      target_id,
      reason,
      metadata
    )
    VALUES (
      v_admin.user_id,
      v_admin.email,
      'report_' || p_status,
      'event_report',
      v_report.id::text,
      v_notes,
      jsonb_build_object('event_id', v_report.event_id, 'took_down_event', v_did_take_down)
    );
  EXCEPTION WHEN OTHERS THEN
    IF v_takedown_res IS NOT NULL AND NOT COALESCE((v_takedown_res ->> 'ok')::boolean, false) THEN
      RETURN jsonb_build_object(
        'ok', false,
        'code', COALESCE(v_takedown_res ->> 'code', 'takedown_failed'),
        'error', COALESCE(v_takedown_res ->> 'error', 'Unable to take down the reported event; report review was rolled back.')
      );
    END IF;
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'review_failed',
      'error', 'Report review could not be completed atomically. No changes were saved.'
    );
  END;

  RETURN jsonb_build_object(
    'ok', true,
    'report_id', v_report.id,
    'status', p_status,
    'took_down_event', v_did_take_down
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_event_report(uuid, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_event_report(uuid, text, text, boolean) TO authenticated;

COMMIT;
