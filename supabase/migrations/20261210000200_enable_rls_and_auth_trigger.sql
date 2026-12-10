-- =============================================================================
-- NIPRIX Event Management — Row-Level Security, Grants & Auth Signup Trigger
-- Migration: 20261210000200_enable_rls_and_auth_trigger.sql
--
-- Scope:
--   1. Creates non-exposed `app_private` schema for security helper functions.
--   2. Enables Row-Level Security (RLS) on all nine core tables.
--   3. Revokes excessive default privileges and grants least-privilege access
--      to `anon` and `authenticated` roles.
--   4. Defines organization-owner isolation policies anchored on `auth.uid()`.
--   5. Defines strict public read policies for published events and currently
--      open registration windows.
--   6. Blocks anonymous/public writes to registrations and registration_answers.
--   7. Adds an `auth.users` signup trigger to provision `organizations` rows.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. PRIVATE SECURITY SCHEMA
-- Not exposed through Supabase Data API (`public` / `graphql_public` only).
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS app_private;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO anon, authenticated;

-- Restrict trigger helper execution from anon/PUBLIC
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_updated_at() TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. NON-RECURSIVE OWNERSHIP HELPER FUNCTIONS
-- All helpers use SECURITY DEFINER with a locked `search_path = ''`,
-- schema-qualified references, and `(SELECT auth.uid())` so ownership checks
-- never depend on client-supplied organization IDs or trigger RLS recursion.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_private.is_organization_active(target_organization_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organizations AS o
    WHERE o.id = target_organization_id
      AND o.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app_private.current_organization_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT o.id
  FROM public.organizations AS o
  WHERE o.owner_user_id = (SELECT auth.uid())
    AND o.status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION app_private.is_event_owner(target_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.events AS e
    INNER JOIN public.organizations AS o
      ON o.id = e.organization_id
    WHERE e.id = target_event_id
      AND o.owner_user_id = (SELECT auth.uid())
      AND o.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_event_page_owner(target_page_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.event_pages AS ep
    INNER JOIN public.events AS e
      ON e.id = ep.event_id
    INNER JOIN public.organizations AS o
      ON o.id = e.organization_id
    WHERE ep.id = target_page_id
      AND o.owner_user_id = (SELECT auth.uid())
      AND o.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_registration_form_owner(target_form_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.registration_forms AS rf
    INNER JOIN public.events AS e
      ON e.id = rf.event_id
    INNER JOIN public.organizations AS o
      ON o.id = e.organization_id
    WHERE rf.id = target_form_id
      AND o.owner_user_id = (SELECT auth.uid())
      AND o.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_registration_owner(target_registration_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.registrations AS r
    INNER JOIN public.events AS e
      ON e.id = r.event_id
    INNER JOIN public.organizations AS o
      ON o.id = e.organization_id
    WHERE r.id = target_registration_id
      AND o.owner_user_id = (SELECT auth.uid())
      AND o.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION app_private.is_organization_active(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.current_organization_id() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.is_event_owner(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.is_event_page_owner(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.is_registration_form_owner(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.is_registration_owner(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION app_private.is_organization_active(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.current_organization_id() TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_event_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_event_page_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_registration_form_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_registration_owner(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. ENABLE ROW-LEVEL SECURITY ON ALL NINE CORE TABLES
-- -----------------------------------------------------------------------------
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_answers ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 4. EXPLICIT LEAST-PRIVILEGE TABLE GRANTS
-- RLS alone is not sufficient: revoke broad defaults and grant only required
-- operations per role. Column-level UPDATE on organizations prevents owners
-- from altering owner_user_id or status directly from client requests.
-- -----------------------------------------------------------------------------

-- organizations: private to owning authenticated user (created by auth trigger)
REVOKE ALL ON TABLE public.organizations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.organizations TO authenticated;
GRANT UPDATE (organization_name, email, phone, description, logo_path)
  ON TABLE public.organizations TO authenticated;

-- events: public SELECT for published events; full CRUD for owning org
REVOKE ALL ON TABLE public.events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.events TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.events TO authenticated;

-- event_pages: public SELECT for published events; full CRUD for owning org
REVOKE ALL ON TABLE public.event_pages FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.event_pages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.event_pages TO authenticated;

-- event_sections: public SELECT for visible sections of published events; CRUD for owner
REVOKE ALL ON TABLE public.event_sections FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.event_sections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.event_sections TO authenticated;

-- registration_forms: public SELECT for active forms during open windows; CRUD for owner
REVOKE ALL ON TABLE public.registration_forms FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.registration_forms TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.registration_forms TO authenticated;

-- registration_fields: public SELECT for enabled fields of open forms; CRUD for owner
REVOKE ALL ON TABLE public.registration_fields FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.registration_fields TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.registration_fields TO authenticated;

-- ticket_categories: public SELECT for active tickets during open windows; CRUD for owner
REVOKE ALL ON TABLE public.ticket_categories FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.ticket_categories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ticket_categories TO authenticated;

-- registrations: strictly private; read-only for owning org (writes handled server-side later)
REVOKE ALL ON TABLE public.registrations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.registrations TO authenticated;

-- registration_answers: strictly private; read-only for owning org (writes handled server-side later)
REVOKE ALL ON TABLE public.registration_answers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.registration_answers TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. RLS POLICIES — ORGANIZATIONS
-- -----------------------------------------------------------------------------
CREATE POLICY organizations_owner_select
  ON public.organizations
  FOR SELECT
  TO authenticated
  USING (owner_user_id = (SELECT auth.uid()));

CREATE POLICY organizations_owner_update
  ON public.organizations
  FOR UPDATE
  TO authenticated
  USING (owner_user_id = (SELECT auth.uid()))
  WITH CHECK (owner_user_id = (SELECT auth.uid()));

-- -----------------------------------------------------------------------------
-- 6. RLS POLICIES — EVENTS
-- -----------------------------------------------------------------------------
CREATE POLICY events_public_select_published
  ON public.events
  FOR SELECT
  TO anon, authenticated
  USING (
    status = 'published'
    AND app_private.is_organization_active(organization_id)
  );

CREATE POLICY events_owner_select
  ON public.events
  FOR SELECT
  TO authenticated
  USING (organization_id = app_private.current_organization_id());

CREATE POLICY events_owner_insert
  ON public.events
  FOR INSERT
  TO authenticated
  WITH CHECK (organization_id = app_private.current_organization_id());

CREATE POLICY events_owner_update
  ON public.events
  FOR UPDATE
  TO authenticated
  USING (organization_id = app_private.current_organization_id())
  WITH CHECK (organization_id = app_private.current_organization_id());

CREATE POLICY events_owner_delete
  ON public.events
  FOR DELETE
  TO authenticated
  USING (organization_id = app_private.current_organization_id());

-- -----------------------------------------------------------------------------
-- 7. RLS POLICIES — EVENT_PAGES
-- -----------------------------------------------------------------------------
CREATE POLICY event_pages_public_select_published
  ON public.event_pages
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id = event_pages.event_id
        AND e.status = 'published'
        AND app_private.is_organization_active(e.organization_id)
    )
  );

CREATE POLICY event_pages_owner_select
  ON public.event_pages
  FOR SELECT
  TO authenticated
  USING (app_private.is_event_owner(event_id));

CREATE POLICY event_pages_owner_insert
  ON public.event_pages
  FOR INSERT
  TO authenticated
  WITH CHECK (app_private.is_event_owner(event_id));

CREATE POLICY event_pages_owner_update
  ON public.event_pages
  FOR UPDATE
  TO authenticated
  USING (app_private.is_event_owner(event_id))
  WITH CHECK (app_private.is_event_owner(event_id));

CREATE POLICY event_pages_owner_delete
  ON public.event_pages
  FOR DELETE
  TO authenticated
  USING (app_private.is_event_owner(event_id));

-- -----------------------------------------------------------------------------
-- 8. RLS POLICIES — EVENT_SECTIONS
-- -----------------------------------------------------------------------------
CREATE POLICY event_sections_public_select_visible
  ON public.event_sections
  FOR SELECT
  TO anon, authenticated
  USING (
    is_visible = true
    AND EXISTS (
      SELECT 1
      FROM public.event_pages AS ep
      INNER JOIN public.events AS e
        ON e.id = ep.event_id
      WHERE ep.id = event_sections.event_page_id
        AND e.status = 'published'
        AND app_private.is_organization_active(e.organization_id)
    )
  );

CREATE POLICY event_sections_owner_select
  ON public.event_sections
  FOR SELECT
  TO authenticated
  USING (app_private.is_event_page_owner(event_page_id));

CREATE POLICY event_sections_owner_insert
  ON public.event_sections
  FOR INSERT
  TO authenticated
  WITH CHECK (app_private.is_event_page_owner(event_page_id));

CREATE POLICY event_sections_owner_update
  ON public.event_sections
  FOR UPDATE
  TO authenticated
  USING (app_private.is_event_page_owner(event_page_id))
  WITH CHECK (app_private.is_event_page_owner(event_page_id));

CREATE POLICY event_sections_owner_delete
  ON public.event_sections
  FOR DELETE
  TO authenticated
  USING (app_private.is_event_page_owner(event_page_id));

-- -----------------------------------------------------------------------------
-- 9. RLS POLICIES — REGISTRATION_FORMS
-- Public access requires: active form, published event, registration_open=true,
-- and current timestamp within the event's registration window (if bounded).
-- -----------------------------------------------------------------------------
CREATE POLICY registration_forms_public_select_open
  ON public.registration_forms
  FOR SELECT
  TO anon, authenticated
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id = registration_forms.event_id
        AND e.status = 'published'
        AND app_private.is_organization_active(e.organization_id)
        AND e.registration_open = true
        AND (e.registration_start_at IS NULL OR now() >= e.registration_start_at)
        AND (e.registration_end_at IS NULL OR now() <= e.registration_end_at)
    )
  );

CREATE POLICY registration_forms_owner_select
  ON public.registration_forms
  FOR SELECT
  TO authenticated
  USING (app_private.is_event_owner(event_id));

CREATE POLICY registration_forms_owner_insert
  ON public.registration_forms
  FOR INSERT
  TO authenticated
  WITH CHECK (app_private.is_event_owner(event_id));

CREATE POLICY registration_forms_owner_update
  ON public.registration_forms
  FOR UPDATE
  TO authenticated
  USING (app_private.is_event_owner(event_id))
  WITH CHECK (app_private.is_event_owner(event_id));

CREATE POLICY registration_forms_owner_delete
  ON public.registration_forms
  FOR DELETE
  TO authenticated
  USING (app_private.is_event_owner(event_id));

-- -----------------------------------------------------------------------------
-- 10. RLS POLICIES — REGISTRATION_FIELDS
-- Public access requires: enabled field, active form, published event,
-- registration_open=true, and valid event registration window.
-- -----------------------------------------------------------------------------
CREATE POLICY registration_fields_public_select_open
  ON public.registration_fields
  FOR SELECT
  TO anon, authenticated
  USING (
    is_enabled = true
    AND EXISTS (
      SELECT 1
      FROM public.registration_forms AS rf
      INNER JOIN public.events AS e
        ON e.id = rf.event_id
      WHERE rf.id = registration_fields.registration_form_id
        AND rf.is_active = true
        AND e.status = 'published'
        AND app_private.is_organization_active(e.organization_id)
        AND e.registration_open = true
        AND (e.registration_start_at IS NULL OR now() >= e.registration_start_at)
        AND (e.registration_end_at IS NULL OR now() <= e.registration_end_at)
    )
  );

CREATE POLICY registration_fields_owner_select
  ON public.registration_fields
  FOR SELECT
  TO authenticated
  USING (app_private.is_registration_form_owner(registration_form_id));

CREATE POLICY registration_fields_owner_insert
  ON public.registration_fields
  FOR INSERT
  TO authenticated
  WITH CHECK (app_private.is_registration_form_owner(registration_form_id));

CREATE POLICY registration_fields_owner_update
  ON public.registration_fields
  FOR UPDATE
  TO authenticated
  USING (app_private.is_registration_form_owner(registration_form_id))
  WITH CHECK (app_private.is_registration_form_owner(registration_form_id));

CREATE POLICY registration_fields_owner_delete
  ON public.registration_fields
  FOR DELETE
  TO authenticated
  USING (app_private.is_registration_form_owner(registration_form_id));

-- -----------------------------------------------------------------------------
-- 11. RLS POLICIES — TICKET_CATEGORIES
-- Public access requires: active ticket category, published event with
-- registration_open=true, and valid effective registration window
-- (ticket-level timestamps override event-level timestamps via COALESCE).
-- -----------------------------------------------------------------------------
CREATE POLICY ticket_categories_public_select_open
  ON public.ticket_categories
  FOR SELECT
  TO anon, authenticated
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id = ticket_categories.event_id
        AND e.status = 'published'
        AND app_private.is_organization_active(e.organization_id)
        AND e.registration_open = true
        AND (
          COALESCE(ticket_categories.registration_start_at, e.registration_start_at) IS NULL
          OR now() >= COALESCE(ticket_categories.registration_start_at, e.registration_start_at)
        )
        AND (
          COALESCE(ticket_categories.registration_end_at, e.registration_end_at) IS NULL
          OR now() <= COALESCE(ticket_categories.registration_end_at, e.registration_end_at)
        )
    )
  );

CREATE POLICY ticket_categories_owner_select
  ON public.ticket_categories
  FOR SELECT
  TO authenticated
  USING (app_private.is_event_owner(event_id));

CREATE POLICY ticket_categories_owner_insert
  ON public.ticket_categories
  FOR INSERT
  TO authenticated
  WITH CHECK (app_private.is_event_owner(event_id));

CREATE POLICY ticket_categories_owner_update
  ON public.ticket_categories
  FOR UPDATE
  TO authenticated
  USING (app_private.is_event_owner(event_id))
  WITH CHECK (app_private.is_event_owner(event_id));

CREATE POLICY ticket_categories_owner_delete
  ON public.ticket_categories
  FOR DELETE
  TO authenticated
  USING (app_private.is_event_owner(event_id));

-- -----------------------------------------------------------------------------
-- 12. RLS POLICIES — REGISTRATIONS & REGISTRATION_ANSWERS (PRIVATE)
-- No public/anonymous SELECT or INSERT policies exist.
-- Authenticated owners may only SELECT records for their own events.
-- Future registration writes will run through a validated server-side RPC.
-- -----------------------------------------------------------------------------
CREATE POLICY registrations_owner_select
  ON public.registrations
  FOR SELECT
  TO authenticated
  USING (app_private.is_event_owner(event_id));

CREATE POLICY registration_answers_owner_select
  ON public.registration_answers
  FOR SELECT
  TO authenticated
  USING (app_private.is_registration_owner(registration_id));

-- -----------------------------------------------------------------------------
-- 13. AUTH SIGNUP TRIGGER (auth.users -> public.organizations)
-- Automatically provisions an organization profile when a new user signs up.
-- Uses raw_user_meta_data solely for initial profile seeding (never for authz).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_private.handle_new_user_organization()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_meta jsonb;
  v_email text;
  v_org_name text;
  v_phone text;
  v_description text;
BEGIN
  v_meta := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);

  v_email := NULLIF(btrim(COALESCE(NEW.email, '')), '');
  IF v_email IS NULL THEN
    v_email := COALESCE(
      NULLIF(btrim(COALESCE(v_meta ->> 'email', '')), ''),
      NEW.id::text || '@pending.niprix.local'
    );
  END IF;

  v_org_name := COALESCE(
    NULLIF(btrim(COALESCE(v_meta ->> 'organization_name', '')), ''),
    NULLIF(btrim(COALESCE(v_meta ->> 'full_name', '')), ''),
    NULLIF(btrim(split_part(v_email, '@', 1)), '') || ' Events',
    'NIPRIX Organization'
  );

  v_phone := NULLIF(btrim(COALESCE(v_meta ->> 'phone', '')), '');
  v_description := NULLIF(btrim(COALESCE(v_meta ->> 'description', '')), '');

  INSERT INTO public.organizations (
    owner_user_id,
    organization_name,
    email,
    phone,
    description,
    status
  )
  VALUES (
    NEW.id,
    v_org_name,
    v_email,
    v_phone,
    v_description,
    'active'
  )
  ON CONFLICT (owner_user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_private.handle_new_user_organization() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created_create_organization ON auth.users;
CREATE TRIGGER on_auth_user_created_create_organization
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION app_private.handle_new_user_organization();
