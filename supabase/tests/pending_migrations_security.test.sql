-- =============================================================================
-- NIPRIX Event Management — Pending Migrations 000500–000900 Security Integration Tests
-- File: supabase/tests/pending_migrations_security.test.sql
--
-- EXECUTION STATUS:
--   AUTHORED TEST SUITE FOR PENDING MIGRATIONS (000500–000900).
--   Run ONLY on a disposable/staging PostgreSQL database where migrations
--   20261209000100 through 20261211000900 have already been applied.
--   Do NOT run against a live production project without explicit approval.
--   All test fixtures run inside BEGIN; ... ROLLBACK;.
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _pending_security_ctx (
  user_admin uuid,
  user_org_a uuid,
  user_org_b uuid,
  org_a uuid,
  org_b uuid,
  event_approved uuid,
  event_taken_down uuid,
  event_b uuid,
  ticket_approved uuid,
  ticket_taken_down uuid,
  form_approved uuid,
  field_text uuid,
  field_file uuid,
  report_id uuid,
  valid_slot_uuid uuid,
  existing_file_path text,
  existing_confirmation_token text
) ON COMMIT DROP;

DO $$
DECLARE
  v_admin uuid := gen_random_uuid();
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_org_a uuid;
  v_org_b uuid;
  v_ev_ok uuid;
  v_ev_td uuid;
  v_ev_b uuid;
  v_page_ok uuid;
  v_form_ok uuid;
  v_f_text uuid;
  v_f_file uuid;
  v_tc_ok uuid;
  v_report_id uuid;
  v_slot_res jsonb;
  v_slot_uuid uuid;
  v_reg_res jsonb;
  v_file_path text;
BEGIN
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec_admin@niprix.test', crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"organization_name":"Admin Host Org"}'::jsonb, now(), now()),
    (v_user_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec_orga@niprix.test', crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"organization_name":"Alpha Pending Org"}'::jsonb, now(), now()),
    (v_user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sec_orgb@niprix.test', crypt('Password123!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"organization_name":"Beta Pending Org"}'::jsonb, now(), now());

  INSERT INTO public.platform_admins (user_id, email, role, is_active)
  VALUES (v_admin, 'sec_admin@niprix.test', 'super_admin', true);

  SELECT id INTO v_org_a FROM public.organizations WHERE owner_user_id = v_user_a;
  SELECT id INTO v_org_b FROM public.organizations WHERE owner_user_id = v_user_b;

  INSERT INTO public.events (organization_id, name, slug, category, start_at, end_at, timezone, event_mode, organizer_name, organizer_email, max_capacity, status, registration_open)
  VALUES
    (v_org_a, 'Approved Security Summit', 'sec-approved-summit', 'Tech', now() + interval '7 days', now() + interval '8 days', 'UTC', 'online', 'Alpha', 'sec_orga@niprix.test', 100, 'published', true),
    (v_org_a, 'Pre-Registration Event', 'sec-pre-td-event', 'Tech', now() + interval '9 days', now() + interval '10 days', 'UTC', 'online', 'Alpha', 'sec_orga@niprix.test', 100, 'published', true),
    (v_org_b, 'Other Org Event', 'sec-other-org-event', 'Tech', now() + interval '11 days', now() + interval '12 days', 'UTC', 'online', 'Beta', 'sec_orgb@niprix.test', 50, 'published', true);

  SELECT id INTO v_ev_ok FROM public.events WHERE slug = 'sec-approved-summit';
  SELECT id INTO v_ev_td FROM public.events WHERE slug = 'sec-pre-td-event';
  SELECT id INTO v_ev_b FROM public.events WHERE slug = 'sec-other-org-event';

  INSERT INTO public.event_pages (event_id, template_key, heading) VALUES (v_ev_ok, 'niprix-modern', 'Security Summit') RETURNING id INTO v_page_ok;
  INSERT INTO public.registration_forms (event_id, title, is_active) VALUES (v_ev_ok, 'Main Form', true) RETURNING id INTO v_form_ok;
  INSERT INTO public.registration_fields (registration_form_id, field_key, label, field_type, is_required, sort_order, is_enabled, validation_rules)
  VALUES
    (v_form_ok, 'company', 'Company', 'short_text', false, 0, true, '{}'::jsonb),
    (v_form_ok, 'id_doc', 'ID Document', 'file', true, 1, true, '{"allowedFileTypes":["application/pdf"],"maxFileSizeMb":2}'::jsonb);

  SELECT id INTO v_f_text FROM public.registration_fields WHERE registration_form_id = v_form_ok AND field_key = 'company';
  SELECT id INTO v_f_file FROM public.registration_fields WHERE registration_form_id = v_form_ok AND field_key = 'id_doc';

  INSERT INTO public.ticket_categories (event_id, name, quantity, is_active)
  VALUES (v_ev_ok, 'General Pass', 100, true)
  RETURNING id INTO v_tc_ok;

  -- Also seed a valid initial registration + pass on v_ev_td so we can test existing confirmation retrieval after takedown
  INSERT INTO public.ticket_categories (event_id, name, quantity, is_active) VALUES (v_ev_td, 'Early Pass', 50, true);
  INSERT INTO public.registration_forms (event_id, title, is_active) VALUES (v_ev_td, 'TD Form', true);
  INSERT INTO public.registration_fields (registration_form_id, field_key, label, field_type, is_required, sort_order, is_enabled)
  SELECT rf.id, 'note', 'Note', 'short_text', false, 0, true FROM public.registration_forms rf WHERE rf.event_id = v_ev_td;

  SELECT public.submit_public_registration(
    'sec-pre-td-event',
    (SELECT id FROM public.ticket_categories WHERE event_id = v_ev_td LIMIT 1),
    'seed-existing-pass-1234',
    'Pre Takedown Attendee',
    'attendee@niprix.test',
    NULL,
    '[]'::jsonb,
    'abcdef1234567890abcdef1234567890'
  ) INTO v_reg_res;

  ASSERT COALESCE((v_reg_res ->> 'ok')::boolean, false), 'Seed registration should succeed before takedown';

  -- Reserve an active upload slot & seed matching storage.objects file row for v_ev_ok
  SELECT public.reserve_participant_upload_slot('sec-approved-summit', v_ev_ok, '1234567890abcdef1234567890abcdef') INTO v_slot_res;
  ASSERT COALESCE((v_slot_res ->> 'ok')::boolean, false), 'Upload slot reservation should succeed';
  v_slot_uuid := (v_slot_res ->> 'upload_uuid')::uuid;
  v_file_path := 'organizations/' || v_org_a::text || '/events/' || v_ev_ok::text || '/registrations/' || v_slot_uuid::text || '/badge.pdf';

  INSERT INTO storage.objects (bucket_id, name, metadata)
  VALUES ('niprix-participant-uploads', v_file_path, '{"size": 4096, "mimetype": "application/pdf"}'::jsonb);

  INSERT INTO public.event_reports (event_id, reason, status)
  VALUES (v_ev_ok, 'Reported test issue', 'open')
  RETURNING id INTO v_report_id;

  INSERT INTO _pending_security_ctx VALUES (
    v_admin, v_user_a, v_user_b, v_org_a, v_org_b,
    v_ev_ok, v_ev_td, v_ev_b,
    v_tc_ok,
    (SELECT id FROM public.ticket_categories WHERE event_id = v_ev_td LIMIT 1),
    v_form_ok, v_f_text, v_f_file, v_report_id,
    v_slot_uuid, v_file_path, v_reg_res ->> 'confirmation_token'
  );
END
$$;

-- Test 1–6: UUID cast safety, path validation, upload slot rules
DO $$
DECLARE
  c record;
  v_bool boolean;
  v_res jsonb;
  i integer;
BEGIN
  SELECT * INTO c FROM _pending_security_ctx;

  -- Malformed UUID strings return FALSE, never SQLSTATE 22P02
  SELECT app_private.can_visitor_upload_registration_file('organizations/not-a-uuid/events/also-bad/registrations/bad-slot/file.pdf') INTO v_bool;
  ASSERT v_bool = false, 'Malformed UUID path must return false cleanly';

  -- Unreserved upload UUID returns FALSE
  SELECT app_private.can_visitor_upload_registration_file('organizations/' || c.org_a || '/events/' || c.event_approved || '/registrations/' || gen_random_uuid() || '/file.pdf') INTO v_bool;
  ASSERT v_bool = false, 'Unreserved upload UUID must return false';

  -- Cross-org / mismatched event UUID returns FALSE
  SELECT app_private.can_visitor_upload_registration_file('organizations/' || c.org_a || '/events/' || c.event_b || '/registrations/' || c.valid_slot_uuid || '/file.pdf') INTO v_bool;
  ASSERT v_bool = false, 'Mismatched org/event path must return false';

  -- Existing file already inside reserved slot blocks second upload in same slot
  SELECT app_private.can_visitor_upload_registration_file('organizations/' || c.org_a || '/events/' || c.event_approved || '/registrations/' || c.valid_slot_uuid || '/second.pdf') INTO v_bool;
  ASSERT v_bool = false, 'Upload slot with existing file must reject second object';

  -- Rate limiting on reserve_participant_upload_slot (max 10 per 15 min)
  FOR i IN 1..10 LOOP
    SELECT public.reserve_participant_upload_slot('sec-approved-summit', c.event_approved, 'rate_test_fp_1234567890abcdef') INTO v_res;
    ASSERT COALESCE((v_res ->> 'ok')::boolean, false), 'Requests 1..10 must succeed';
  END LOOP;
  SELECT public.reserve_participant_upload_slot('sec-approved-summit', c.event_approved, 'rate_test_fp_1234567890abcdef') INTO v_res;
  ASSERT (v_res ->> 'code') = 'rate_limited', '11th upload slot request within 15m must be rate-limited';
END
$$;

-- Test 7–13: Numeric validation, storage.objects checks, anti-reuse, consumed slots
DO $$
DECLARE
  c record;
  v_res jsonb;
  v_bad_payload jsonb;
BEGIN
  SELECT * INTO c FROM _pending_security_ctx;

  -- Non-integer / negative / overflow sizeBytes rejected cleanly without SQL error
  FOREACH v_bad_payload IN ARRAY ARRAY[
    '{"path":"x","fileName":"a.pdf","mimeType":"application/pdf","sizeBytes":-5}'::jsonb,
    '{"path":"x","fileName":"a.pdf","mimeType":"application/pdf","sizeBytes":12.34}'::jsonb,
    '{"path":"x","fileName":"a.pdf","mimeType":"application/pdf","sizeBytes":"abc"}'::jsonb,
    '{"path":"x","fileName":"a.pdf","mimeType":"application/pdf","sizeBytes":999999999999999999999}'::jsonb
  ] LOOP
    SELECT public.submit_public_registration(
      'sec-approved-summit',
      c.ticket_approved,
      'bad-size-' || gen_random_uuid()::text,
      'Test Visitor',
      'v@niprix.test',
      NULL,
      jsonb_build_array(jsonb_build_object('registration_field_id', c.field_file, 'field_key', 'id_doc', 'answer', v_bad_payload)),
      'fp_good_1234567890abcdef12345678'
    ) INTO v_res;
    ASSERT (v_res ->> 'code') = 'validation_error', 'Malformed sizeBytes must return clean validation_error';
  END LOOP;

  -- Invalid maxFileSizeMb rule in field validation_rules returns clean validation_error (not 22P02)
  UPDATE public.registration_fields
  SET validation_rules = '{"allowedFileTypes":["application/pdf"],"maxFileSizeMb":1.5}'::jsonb
  WHERE id = c.field_file;

  SELECT public.submit_public_registration(
    'sec-approved-summit',
    c.ticket_approved,
    'bad-maxmb-' || gen_random_uuid()::text,
    'Test Visitor',
    'v@niprix.test',
    NULL,
    jsonb_build_array(jsonb_build_object(
      'registration_field_id', c.field_file,
      'field_key', 'id_doc',
      'answer', jsonb_build_object(
        'path', c.existing_file_path,
        'fileName', 'badge.pdf',
        'mimeType', 'application/pdf',
        'sizeBytes', 4096
      )
    )),
    'fp_good_1234567890abcdef12345678'
  ) INTO v_res;
  ASSERT (v_res ->> 'code') = 'validation_error', 'Non-integer maxFileSizeMb must return validation_error';

  UPDATE public.registration_fields
  SET validation_rules = '{"allowedFileTypes":["application/pdf"],"maxFileSizeMb":2}'::jsonb
  WHERE id = c.field_file;

  -- Nonexistent storage.objects file rejected cleanly
  SELECT public.submit_public_registration(
    'sec-approved-summit',
    c.ticket_approved,
    'missing-file-' || gen_random_uuid()::text,
    'Test Visitor',
    'v@niprix.test',
    NULL,
    jsonb_build_array(jsonb_build_object(
      'registration_field_id', c.field_file,
      'field_key', 'id_doc',
      'answer', jsonb_build_object(
        'path', 'organizations/' || c.org_a || '/events/' || c.event_approved || '/registrations/' || gen_random_uuid() || '/ghost.pdf',
        'fileName', 'ghost.pdf',
        'mimeType', 'application/pdf',
        'sizeBytes', 2048
      )
    )),
    'fp_good_1234567890abcdef12345678'
  ) INTO v_res;
  ASSERT (v_res ->> 'code') = 'validation_error', 'Missing storage object must fail registration';

  -- Legitimate file registration succeeds and consumes slot
  SELECT public.submit_public_registration(
    'sec-approved-summit',
    c.ticket_approved,
    'valid-file-' || gen_random_uuid()::text,
    'Legit Visitor',
    'legit@niprix.test',
    NULL,
    jsonb_build_array(jsonb_build_object(
      'registration_field_id', c.field_file,
      'field_key', 'id_doc',
      'answer', jsonb_build_object(
        'path', c.existing_file_path,
        'fileName', 'badge.pdf',
        'mimeType', 'application/pdf',
        'sizeBytes', 4096
      )
    )),
    'fp_good_1234567890abcdef12345678'
  ) INTO v_res;
  ASSERT COALESCE((v_res ->> 'ok')::boolean, false), 'Valid storage object + active slot must succeed';

  -- Reusing the exact same file path across a second registration is blocked
  SELECT public.submit_public_registration(
    'sec-approved-summit',
    c.ticket_approved,
    'reuse-file-' || gen_random_uuid()::text,
    'Replay Visitor',
    'replay@niprix.test',
    NULL,
    jsonb_build_array(jsonb_build_object(
      'registration_field_id', c.field_file,
      'field_key', 'id_doc',
      'answer', jsonb_build_object(
        'path', c.existing_file_path,
        'fileName', 'badge.pdf',
        'mimeType', 'application/pdf',
        'sizeBytes', 4096
      )
    )),
    'fp_good_1234567890abcdef12345678'
  ) INTO v_res;
  ASSERT (v_res ->> 'code') = 'validation_error', 'File reuse across registrations must be blocked';
END
$$;

-- Test 14–22: Moderation enforcement, confirmation pass preservation, trigger tampering block, atomic report review & function grants
DO $$
DECLARE
  c record;
  v_res jsonb;
  v_row_count integer;
  v_report_status text;
  v_conf_count integer;
BEGIN
  SELECT * INTO c FROM _pending_security_ctx;

  -- Check function execution grants match least-privilege expectations
  ASSERT has_function_privilege('anon', 'public.get_public_event_ticket_summary(text)', 'EXECUTE') = true;
  ASSERT has_function_privilege('authenticated', 'public.get_public_event_ticket_summary(text)', 'EXECUTE') = true;
  ASSERT has_function_privilege('anon', 'public.get_public_registration_confirmation(text, text)', 'EXECUTE') = true;
  ASSERT has_function_privilege('authenticated', 'app_private.protect_event_moderation_columns()', 'EXECUTE') = false;

  -- Admin takes down v_ev_td
  PERFORM set_config('request.jwt.claims', json_build_object('sub', c.user_admin::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', c.user_admin::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  SET LOCAL ROLE authenticated;

  SELECT public.admin_moderate_event(c.event_taken_down, 'take_down', 'Policy violation during security verification') INTO v_res;
  ASSERT COALESCE((v_res ->> 'ok')::boolean, false), 'Platform admin takedown should succeed';
  ASSERT COALESCE(current_setting('app.admin_rpc', true), '') = '', 'app.admin_rpc must be reset immediately after update';

  -- admin_review_event_report validation & atomic rollback test
  SELECT public.admin_review_event_report(c.report_id, 'reviewed', 'Note only', true) INTO v_res;
  ASSERT (v_res ->> 'code') = 'validation_error', 'p_take_down_event must require resolved status';

  SELECT public.admin_review_event_report(c.report_id, 'resolved', 'ab', true) INTO v_res;
  ASSERT (v_res ->> 'code') = 'validation_error', 'Too-short takedown note must fail upfront without mutating report';

  RESET ROLE;
  SELECT status INTO v_report_status FROM public.event_reports WHERE id = c.report_id;
  ASSERT v_report_status = 'open', 'Failed report review must preserve report status as open';

  -- Switch to normal Org A owner & verify tamper attempts are rejected cleanly
  PERFORM set_config('request.jwt.claims', json_build_object('sub', c.user_org_a::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', c.user_org_a::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  SET LOCAL ROLE authenticated;

  BEGIN
    PERFORM set_config('app.admin_rpc', 'true', true);
    UPDATE public.events SET moderation_status = 'approved' WHERE id = c.event_taken_down;
    RAISE EXCEPTION 'Org owner must NOT bypass moderation trigger using forged app.admin_rpc!';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    UPDATE public.events SET registration_open = true WHERE id = c.event_taken_down;
    RAISE EXCEPTION 'Org owner must NOT reopen registration on a taken_down event!';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Normal org owner edit on approved event continues to succeed
  UPDATE public.events SET description = 'Updated approved event description' WHERE id = c.event_approved;

  RESET ROLE;

  -- Visitor checks on taken-down event: ticket summary = 0 rows, upload slot = denied, registration = blocked, confirmation pass = preserved (zero PII)
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claim.role', 'anon', true);
  SET LOCAL ROLE anon;

  SELECT COUNT(*) INTO v_row_count FROM public.get_public_event_ticket_summary('sec-pre-td-event');
  ASSERT v_row_count = 0, 'Taken-down event must return 0 public ticket summary rows';

  SELECT public.reserve_participant_upload_slot('sec-pre-td-event', c.event_taken_down, '1234567890abcdef1234567890abcdef') INTO v_res;
  ASSERT COALESCE((v_res ->> 'ok')::boolean, false) = false, 'Taken-down event must reject upload slot reservation';

  SELECT public.submit_public_registration('sec-pre-td-event', c.ticket_taken_down, 'new-reg-blocked-1234', 'Blocked Attendee', 'b@niprix.test', NULL, '[]'::jsonb, '1234567890abcdef1234567890abcdef') INTO v_res;
  ASSERT (v_res ->> 'code') = 'event_taken_down', 'Taken-down event must block new registrations with event_taken_down';

  SELECT COUNT(*) INTO v_conf_count
  FROM public.get_public_registration_confirmation('sec-pre-td-event', c.existing_confirmation_token);
  ASSERT v_conf_count = 1, 'Existing registered attendee confirmation pass must still load without PII';

  RESET ROLE;
END
$$;

ROLLBACK;
