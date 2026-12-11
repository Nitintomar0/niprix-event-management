-- =============================================================================
-- NIPRIX Event Management — RLS, Grants & Auth Trigger Verification Suite
-- File: supabase/tests/database_rls.test.sql
--
-- Purpose:
--   Verifies migrations:
--     1. 20261209000100_create_core_schema.sql
--     2. 20261210000200_enable_rls_and_auth_trigger.sql
--
-- Execution Model & Separation:
--   * Wrapped in BEGIN ... ROLLBACK so running this file never persists test data.
--   * SECTION A tests the auth.users signup trigger and anonymous (anon) public
--     vs private boundaries.
--   * SECTION B tests cross-organization owner isolation using two distinct
--     authenticated user contexts (`request.jwt.claims` + `SET LOCAL ROLE
--     authenticated`). In live Supabase Auth integration testing, repeat Section
--     B using two real JWT sessions from Supabase Auth.
--   * NOTE: This file is a local SQL verification script and has NOT been
--     executed against any remote Supabase database during Part 3.
-- =============================================================================

BEGIN;

-- =============================================================================
-- SETUP FIXTURES (as privileged migration role before switching roles)
-- =============================================================================
DO $$
DECLARE
  v_user_a uuid := '11111111-1111-4111-8111-111111111111';
  v_user_b uuid := '22222222-2222-4222-8222-222222222222';
  v_org_a uuid;
  v_org_b uuid;
  v_org_a_name text;
  v_org_b_name text;
  v_evt_a_pub uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_evt_a_draft uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  v_evt_b_pub uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
  v_page_a_pub uuid := 'aaaa1111-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_page_a_draft uuid := 'aaaa1111-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  v_form_a_pub uuid := 'aaaa2222-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_form_a_draft uuid := 'aaaa2222-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  v_field_a_pub uuid := 'aaaa3333-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_ticket_a_pub uuid := 'aaaa4444-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_ticket_a_closed uuid := 'aaaa4444-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  v_ticket_b_pub uuid := 'bbbb4444-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
  v_reg_a uuid := 'aaaa5555-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  v_reg_b uuid := 'bbbb5555-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
BEGIN
  -- 1) Test auth.users signup trigger with explicit organization_name
  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES (
    v_user_a,
    'owner.a@niprix-test.local',
    '{"organization_name": "Org Alpha Events", "phone": "+1-415-555-0101", "description": "Alpha organizer"}'::jsonb
  );

  -- 2) Test auth.users signup trigger fallback when organization_name is missing
  INSERT INTO auth.users (id, email, raw_user_meta_data)
  VALUES (
    v_user_b,
    'owner.b@niprix-test.local',
    '{}'::jsonb
  );

  SELECT id, organization_name
    INTO v_org_a, v_org_a_name
  FROM public.organizations
  WHERE owner_user_id = v_user_a;

  SELECT id, organization_name
    INTO v_org_b, v_org_b_name
  FROM public.organizations
  WHERE owner_user_id = v_user_b;

  IF v_org_a IS NULL OR v_org_a_name <> 'Org Alpha Events' THEN
    RAISE EXCEPTION 'TEST FAILED: Signup trigger did not create Organization A with metadata name';
  END IF;

  IF v_org_b IS NULL OR v_org_b_name <> 'owner.b Events' THEN
    RAISE EXCEPTION 'TEST FAILED: Signup trigger fallback name mismatch: got %', v_org_b_name;
  END IF;

  -- Store Org B's real UUID in a transaction-local GUC for Section B cross-org RLS tests
  PERFORM set_config('niprix.test.org_b', v_org_b::text, true);

  -- Seed published + draft events for Org A, and published event for Org B
  INSERT INTO public.events (
    id, organization_id, name, slug, category, start_at, end_at,
    event_mode, organizer_name, organizer_email, max_capacity,
    status, registration_open
  )
  VALUES
    (
      v_evt_a_pub, v_org_a, 'Alpha Published Summit', 'alpha-published-summit',
      'Conference', now() + interval '10 days', now() + interval '11 days',
      'offline', 'Owner A', 'owner.a@niprix-test.local', 500,
      'published', true
    ),
    (
      v_evt_a_draft, v_org_a, 'Alpha Secret Draft', 'alpha-secret-draft',
      'Workshop', now() + interval '20 days', now() + interval '21 days',
      'online', 'Owner A', 'owner.a@niprix-test.local', 100,
      'draft', false
    ),
    (
      v_evt_b_pub, v_org_b, 'Beta Published Forum', 'beta-published-forum',
      'Forum', now() + interval '15 days', now() + interval '16 days',
      'online', 'Owner B', 'owner.b@niprix-test.local', 250,
      'published', true
    );

  -- Event pages & sections (1 visible + 1 hidden on published; 1 on draft)
  INSERT INTO public.event_pages (id, event_id, heading)
  VALUES
    (v_page_a_pub, v_evt_a_pub, 'Welcome to Alpha'),
    (v_page_a_draft, v_evt_a_draft, 'Hidden Draft Heading');

  INSERT INTO public.event_sections (event_page_id, section_type, title, sort_order, is_visible)
  VALUES
    (v_page_a_pub, 'about', 'Visible About', 0, true),
    (v_page_a_pub, 'sponsors', 'Hidden Sponsors', 1, false),
    (v_page_a_draft, 'about', 'Draft About', 0, true);

  -- Forms & fields
  INSERT INTO public.registration_forms (id, event_id, title, is_active)
  VALUES
    (v_form_a_pub, v_evt_a_pub, 'Alpha Registration', true),
    (v_form_a_draft, v_evt_a_draft, 'Draft Form', true);

  INSERT INTO public.registration_fields (
    id, registration_form_id, field_key, label, field_type, is_enabled
  )
  VALUES
    (v_field_a_pub, v_form_a_pub, 'company', 'Company Name', 'short_text', true),
    ('aaaa3333-aaaa-4aaa-8aaa-aaaaaaaaaaa2', v_form_a_pub, 'internal_notes', 'Internal Notes', 'long_text', false);

  -- Ticket categories (1 open, 1 expired window)
  INSERT INTO public.ticket_categories (
    id, event_id, name, quantity, is_active, registration_end_at
  )
  VALUES
    (v_ticket_a_pub, v_evt_a_pub, 'General Admission', 200, true, now() + interval '9 days'),
    (v_ticket_a_closed, v_evt_a_pub, 'Early Bird Expired', 50, true, now() - interval '1 day'),
    (v_ticket_b_pub, v_evt_b_pub, 'Beta Standard', 150, true, NULL);

  -- Private registrations & answers for both orgs
  INSERT INTO public.registrations (
    id, event_id, ticket_category_id, registration_code, participant_name, email
  )
  VALUES
    (v_reg_a, v_evt_a_pub, v_ticket_a_pub, 'NIP-A-0001', 'Alice Guest', 'alice@example.com'),
    (v_reg_b, v_evt_b_pub, v_ticket_b_pub, 'NIP-B-0001', 'Bob Guest', 'bob@example.com');

  INSERT INTO public.registration_answers (
    registration_id, registration_field_id, field_key, field_label, field_type, answer
  )
  VALUES
    (v_reg_a, v_field_a_pub, 'company', 'Company Name', 'short_text', '"Acme Corp"'::jsonb);

  -- Verify neither anon nor authenticated holds direct INSERT privileges on
  -- private participant registration tables
  IF has_table_privilege('anon', 'public.registrations', 'INSERT') THEN
    RAISE EXCEPTION 'TEST FAILED: anon unexpectedly has direct INSERT grant on public.registrations';
  END IF;

  IF has_table_privilege('authenticated', 'public.registrations', 'INSERT') THEN
    RAISE EXCEPTION 'TEST FAILED: authenticated unexpectedly has direct INSERT grant on public.registrations';
  END IF;

  IF has_table_privilege('anon', 'public.registration_answers', 'INSERT') THEN
    RAISE EXCEPTION 'TEST FAILED: anon unexpectedly has direct INSERT grant on public.registration_answers';
  END IF;

  IF has_table_privilege('authenticated', 'public.registration_answers', 'INSERT') THEN
    RAISE EXCEPTION 'TEST FAILED: authenticated unexpectedly has direct INSERT grant on public.registration_answers';
  END IF;
END $$;

-- =============================================================================
-- SECTION A — ANONYMOUS (anon) ACCESS BOUNDARY TESTS
-- Runnable in a single SQL session using SET LOCAL ROLE anon.
-- =============================================================================
SET LOCAL ROLE anon;

DO $$
DECLARE
  v_count integer;
  v_denied boolean;
BEGIN
  -- A1: Published events ARE publicly visible; draft events are NOT
  SELECT count(*) INTO v_count
  FROM public.events
  WHERE slug = 'alpha-published-summit';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: anon could not view published event';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.events
  WHERE slug = 'alpha-secret-draft';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: anon could view draft event';
  END IF;

  -- A2: Public sees only visible sections of published events
  SELECT count(*) INTO v_count FROM public.event_sections;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: anon expected 1 visible published section, saw %', v_count;
  END IF;

  -- A3: Public sees only active forms, enabled fields, and open-window tickets
  SELECT count(*) INTO v_count FROM public.registration_forms;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: anon expected 1 open registration form, saw %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.registration_fields;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: anon expected 1 enabled field on open form, saw %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.ticket_categories WHERE event_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: anon expected 1 valid-window ticket for Alpha, saw %', v_count;
  END IF;

  -- A4: anon CANNOT read private tables (organizations, registrations, registration_answers)
  v_denied := false;
  BEGIN
    PERFORM count(*) FROM public.organizations;
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'TEST FAILED: anon was allowed to SELECT public.organizations';
  END IF;

  v_denied := false;
  BEGIN
    PERFORM count(*) FROM public.registrations;
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'TEST FAILED: anon was allowed to SELECT public.registrations';
  END IF;

  v_denied := false;
  BEGIN
    PERFORM count(*) FROM public.registration_answers;
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'TEST FAILED: anon was allowed to SELECT public.registration_answers';
  END IF;

  -- A5: anon CANNOT INSERT registrations or registration_answers
  --     Catch ONLY `insufficient_privilege` so constraint/FK errors never pass falsely.
  v_denied := false;
  BEGIN
    INSERT INTO public.registrations (
      event_id, ticket_category_id, registration_code, participant_name, email
    )
    VALUES (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'aaaa4444-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'NIP-ANON-9999',
      'Evil Anonymous',
      'evil@example.com'
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'TEST FAILED: anon was allowed to INSERT into public.registrations';
  END IF;

  -- A6: anon CANNOT INSERT directly into public.registration_answers
  v_denied := false;
  BEGIN
    INSERT INTO public.registration_answers (
      registration_id, registration_field_id, field_key, field_label, field_type, answer
    )
    VALUES (
      'aaaa5555-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'aaaa3333-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'company_anon_attempt',
      'Company Name',
      'short_text',
      '"Anon Corp"'::jsonb
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'TEST FAILED: anon was allowed to INSERT into public.registration_answers';
  END IF;
END $$;

RESET ROLE;

-- =============================================================================
-- SECTION B — CROSS-ORGANIZATION ISOLATION TESTS (TWO AUTHENTICATED OWNERS)
-- Simulates User A and User B via `request.jwt.claims` + `authenticated` role.
-- In end-to-end QA, also verify with two real authenticated Supabase sessions.
-- =============================================================================
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

DO $$
DECLARE
  v_count integer;
  v_blocked boolean;
BEGIN
  -- B1: User A sees only their own organization
  SELECT count(*) INTO v_count FROM public.organizations;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: User A expected 1 organization, saw %', v_count;
  END IF;

  -- B2: Event & private registration visibility for User A:
  --     - Sees own published event
  --     - Sees own draft event
  --     - Sees Organization B's published event (via public SELECT policy)
  --     - Sees ONLY Org A's registration/answer rows (never Org B private rows)
  SELECT count(*) INTO v_count
  FROM public.events
  WHERE slug = 'alpha-published-summit';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: User A could not view own published event';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.events
  WHERE slug = 'alpha-secret-draft';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: User A could not view own draft event';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.events
  WHERE slug = 'beta-published-forum';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: User A could not view Org B published event via public policy';
  END IF;

  SELECT count(*) INTO v_count FROM public.registrations;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: User A expected 1 registration (own org only), saw %', v_count;
  END IF;

  SELECT count(*) INTO v_count
  FROM public.registrations
  WHERE registration_code = 'NIP-B-0001';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: User A accessed Org B participant record';
  END IF;

  SELECT count(*) INTO v_count FROM public.registration_answers;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED: User A expected 1 own registration answer, saw %', v_count;
  END IF;

  -- B3: User A CANNOT insert an event with Org B's real existing organization_id
  --     Reads Org B's real UUID from transaction-local `niprix.test.org_b` and catches
  --     only `insufficient_privilege` (RLS violation) so FK/check errors never pass falsely.
  v_blocked := false;
  BEGIN
    INSERT INTO public.events (
      organization_id, name, slug, category, start_at, end_at,
      event_mode, organizer_name, organizer_email, max_capacity
    )
    VALUES (
      current_setting('niprix.test.org_b')::uuid,
      'Hijacked Event',
      'hijacked-event',
      'Conference',
      now() + interval '5 days',
      now() + interval '6 days',
      'online',
      'Attacker',
      'attacker@example.com',
      10
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED: User A inserted event for Org B organization_id';
  END IF;

  -- B4: User A CANNOT escalate organizations.owner_user_id or status
  v_blocked := false;
  BEGIN
    UPDATE public.organizations
    SET status = 'suspended'
    WHERE owner_user_id = '11111111-1111-4111-8111-111111111111';
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED: User A was allowed to UPDATE restricted status column';
  END IF;

  -- B5: User A CANNOT insert directly into public.registrations or public.registration_answers
  --     Catch ONLY `insufficient_privilege` so constraint/FK errors never pass falsely.
  v_blocked := false;
  BEGIN
    INSERT INTO public.registrations (
      event_id, ticket_category_id, registration_code, participant_name, email
    )
    VALUES (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'aaaa4444-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'NIP-BYPASS-0001',
      'Bypass Attempt',
      'bypass@example.com'
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED: authenticated user bypassed server-side registration restriction';
  END IF;

  -- B5b: User A CANNOT insert directly into public.registration_answers
  v_blocked := false;
  BEGIN
    INSERT INTO public.registration_answers (
      registration_id, registration_field_id, field_key, field_label, field_type, answer
    )
    VALUES (
      'aaaa5555-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'aaaa3333-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'company_auth_attempt',
      'Company Name',
      'short_text',
      '"Bypass Corp"'::jsonb
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED: authenticated user bypassed server-side registration_answers restriction';
  END IF;
END $$;

-- Switch to User B and verify isolation from User A's draft event & registrations
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

DO $$
DECLARE
  v_count integer;
  v_updated integer;
BEGIN
  -- B6: User B cannot see User A's draft event
  SELECT count(*) INTO v_count
  FROM public.events
  WHERE slug = 'alpha-secret-draft';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: User B could see User A draft event';
  END IF;

  -- B7: User B cannot see User A's registration or answer records
  SELECT count(*) INTO v_count
  FROM public.registrations
  WHERE registration_code = 'NIP-A-0001';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: User B could see User A registration';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.registration_answers;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: User B could see User A registration answers';
  END IF;

  -- B8: User B cannot update User A's published event
  UPDATE public.events
  SET name = 'Defaced by B'
  WHERE slug = 'alpha-published-summit';
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: User B updated User A event';
  END IF;
END $$;

RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);

-- =============================================================================
-- SECTION C — INACTIVE & SUSPENDED ORGANIZATION ENFORCEMENT
-- Verifies that setting an organization to `inactive` or `suspended`
-- hides its published events/pages/sections/forms/fields/tickets publicly and
-- blocks owner management while preserving owner read access to organizations.
-- =============================================================================

-- C1: Mark Org A as `inactive`
UPDATE public.organizations
SET status = 'inactive'
WHERE owner_user_id = '11111111-1111-4111-8111-111111111111';

SET LOCAL ROLE anon;
DO $$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.events WHERE slug = 'alpha-published-summit';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: inactive organization published event still visible to anon';
  END IF;

  SELECT count(*) INTO v_count FROM public.event_pages WHERE event_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: inactive organization event_page still visible to anon';
  END IF;

  SELECT count(*) INTO v_count FROM public.event_sections WHERE event_page_id = 'aaaa1111-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: inactive organization event_sections still visible to anon';
  END IF;

  SELECT count(*) INTO v_count FROM public.registration_forms WHERE event_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: inactive organization registration_form still visible to anon';
  END IF;

  SELECT count(*) INTO v_count FROM public.registration_fields WHERE registration_form_id = 'aaaa2222-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: inactive organization registration_fields still visible to anon';
  END IF;

  SELECT count(*) INTO v_count FROM public.ticket_categories WHERE event_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: inactive organization ticket_categories still visible to anon';
  END IF;
END $$;
RESET ROLE;

-- Verify inactive owner retains access to own organizations row (status visible)
-- but cannot manage events or view participant registrations
SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

DO $$
DECLARE
  v_status text;
  v_count integer;
  v_blocked boolean;
BEGIN
  SELECT status INTO v_status FROM public.organizations;
  IF v_status <> 'inactive' THEN
    RAISE EXCEPTION 'TEST FAILED: inactive owner could not view own organization status';
  END IF;

  -- Inactive owner cannot view own draft event or registrations
  SELECT count(*) INTO v_count FROM public.events WHERE slug = 'alpha-secret-draft';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: inactive owner still saw draft event';
  END IF;

  SELECT count(*) INTO v_count FROM public.registrations;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: inactive owner still accessed registrations';
  END IF;

  -- Inactive owner cannot insert new events
  v_blocked := false;
  BEGIN
    INSERT INTO public.events (
      organization_id, name, slug, category, start_at, end_at,
      event_mode, organizer_name, organizer_email, max_capacity
    )
    SELECT
      o.id, 'Blocked Inactive Event', 'blocked-inactive-event', 'Workshop',
      now() + interval '5 days', now() + interval '6 days',
      'online', 'Owner A', 'owner.a@niprix-test.local', 50
    FROM public.organizations o;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED: inactive organization created an event';
  END IF;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);

-- C2: Mark Org A as `suspended` and verify public + owner isolation
UPDATE public.organizations
SET status = 'suspended'
WHERE owner_user_id = '11111111-1111-4111-8111-111111111111';

SET LOCAL ROLE anon;
DO $$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM public.events WHERE slug = 'alpha-published-summit';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: suspended organization published event still visible to anon';
  END IF;
END $$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

DO $$
DECLARE
  v_status text;
  v_updated integer;
  v_blocked boolean;
BEGIN
  SELECT status INTO v_status FROM public.organizations;
  IF v_status <> 'suspended' THEN
    RAISE EXCEPTION 'TEST FAILED: suspended owner could not view own organization status';
  END IF;

  -- Suspended owner cannot update existing events
  UPDATE public.events SET name = 'Should Fail' WHERE slug = 'alpha-published-summit';
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED: suspended owner updated an event';
  END IF;

  -- Suspended owner cannot self-reactivate organization status
  v_blocked := false;
  BEGIN
    UPDATE public.organizations SET status = 'active';
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED: suspended owner self-reactivated status';
  END IF;
END $$;

RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);

-- =============================================================================
-- SECTION D: PUBLIC AGGREGATE AVAILABILITY RPC TESTS (Migration 000500)
-- Execute only when `public.get_public_event_ticket_summary(text)` exists.
-- =============================================================================
UPDATE public.organizations
SET status = 'active'
WHERE owner_user_id = '11111111-1111-4111-8111-111111111111';

SET LOCAL ROLE anon;
DO $$
DECLARE
  v_has_fn boolean;
  v_count integer;
  v_event_occ bigint;
  v_cat_occ bigint;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM pg_proc AS p
    INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'get_public_event_ticket_summary'
  ) INTO v_has_fn;

  IF v_has_fn THEN
    -- D1: Published active-org slug returns active categories & non-cancelled aggregates
    SELECT count(*), max(event_non_cancelled_registrations), max(category_active_registrations)
    INTO v_count, v_event_occ, v_cat_occ
    FROM public.get_public_event_ticket_summary('alpha-published-summit');

    IF v_count < 1 OR v_event_occ IS NULL OR v_cat_occ IS NULL THEN
      RAISE EXCEPTION 'TEST FAILED: published event summary RPC returned empty or null counts';
    END IF;

    -- D2: Draft event slug returns 0 rows
    SELECT count(*) INTO v_count
    FROM public.get_public_event_ticket_summary('alpha-secret-draft');
    IF v_count <> 0 THEN
      RAISE EXCEPTION 'TEST FAILED: draft event leaked through public summary RPC';
    END IF;

    -- D3: Invalid/traversal input returns 0 rows safely
    SELECT count(*) INTO v_count
    FROM public.get_public_event_ticket_summary('../invalid slug');
    IF v_count <> 0 THEN
      RAISE EXCEPTION 'TEST FAILED: malformed slug returned rows in public summary RPC';
    END IF;
  END IF;
END $$;
RESET ROLE;

-- =============================================================================
-- SECTION E: ATOMIC REGISTRATION & CONFIRMATION SECURITY (Migration 000600)
-- Execute only when `public.submit_public_registration` exists.
-- =============================================================================
SET LOCAL ROLE anon;
DO $$
DECLARE
  v_has_submit_fn boolean;
  v_submit_res jsonb;
  v_conf_count integer;
  v_priv boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM pg_proc AS p
    INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'submit_public_registration'
  ) INTO v_has_submit_fn;

  IF v_has_submit_fn THEN
    -- E1: Draft event slug is rejected cleanly
    v_submit_res := public.submit_public_registration(
      'alpha-secret-draft',
      'aaaa3333-aaaa-4aaa-8aaa-aaaaaaaaaaa1'::uuid,
      'test-idem-key-0001',
      'Visitor One',
      'visitor1@example.com',
      NULL,
      '[]'::jsonb,
      NULL
    );
    IF (v_submit_res ->> 'ok')::boolean IS NOT false THEN
      RAISE EXCEPTION 'TEST FAILED: draft event accepted public registration';
    END IF;

    -- E2: Foreign / wrong-event ticket category is rejected cleanly
    v_submit_res := public.submit_public_registration(
      'alpha-published-summit',
      gen_random_uuid(),
      'test-idem-key-0002',
      'Visitor Two',
      'visitor2@example.com',
      NULL,
      '[]'::jsonb,
      NULL
    );
    IF (v_submit_res ->> 'ok')::boolean IS NOT false THEN
      RAISE EXCEPTION 'TEST FAILED: invalid ticket category accepted public registration';
    END IF;

    -- E3: Invalid confirmation token returns 0 rows
    SELECT count(*) INTO v_conf_count
    FROM public.get_public_registration_confirmation(
      'alpha-published-summit',
      'invalid-token'
    );
    IF v_conf_count <> 0 THEN
      RAISE EXCEPTION 'TEST FAILED: invalid confirmation token returned rows';
    END IF;

    -- E4: Ensure anon has zero direct SELECT privileges on outbox/rate_limit tables
    SELECT has_table_privilege('anon', 'public.registration_email_deliveries', 'SELECT') INTO v_priv;
    IF v_priv THEN
      RAISE EXCEPTION 'TEST FAILED: anon has SELECT privilege on registration_email_deliveries';
    END IF;

    SELECT has_table_privilege('anon', 'public.registration_rate_limits', 'SELECT') INTO v_priv;
    IF v_priv THEN
      RAISE EXCEPTION 'TEST FAILED: anon has SELECT privilege on registration_rate_limits';
    END IF;
  END IF;
END $$;
RESET ROLE;

-- Clean up everything without persisting any fixture rows
ROLLBACK;

-- =============================================================================
-- EFFECTIVE PRIVILEGES VERIFICATION QUERY (READ-ONLY)
-- Expected output after applying `20261210000400_restore_private_registration_grants.sql`:
--   registration_answers | anon          | false | false | false | false
--   registration_answers | authenticated | true  | false | false | false
--   registrations        | anon          | false | false | false | false
--   registrations        | authenticated | true  | false | false | false
-- =============================================================================
SELECT
  t.table_schema || '.' || t.table_name AS table_name,
  r.role_name,
  has_table_privilege(r.role_name, t.table_schema || '.' || t.table_name, 'SELECT') AS can_select,
  has_table_privilege(r.role_name, t.table_schema || '.' || t.table_name, 'INSERT') AS can_insert,
  has_table_privilege(r.role_name, t.table_schema || '.' || t.table_name, 'UPDATE') AS can_update,
  has_table_privilege(r.role_name, t.table_schema || '.' || t.table_name, 'DELETE') AS can_delete
FROM (
  VALUES
    ('public', 'registrations'),
    ('public', 'registration_answers')
) AS t(table_schema, table_name)
CROSS JOIN (
  VALUES
    ('anon'),
    ('authenticated')
) AS r(role_name)
ORDER BY t.table_name, r.role_name;
