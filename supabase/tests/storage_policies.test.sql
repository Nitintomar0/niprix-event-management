-- =============================================================================
-- NIPRIX Event Management — Read-Only Storage Configuration & RLS Verification
-- File: supabase/tests/storage_policies.test.sql
--
-- Purpose:
--   Read-only SQL Editor verification for `niprix-event-media` Storage setup
--   from migration `20261210000300_storage_policies.sql`.
--
-- Why Read-Only:
--   Supabase enforces the `protect_delete()` trigger on `storage.objects` to
--   prevent direct SQL deletes that could orphan physical storage blobs.
--   Therefore, behavioral Storage upload/list/move/remove tests are executed
--   through the real Supabase Storage SDK (`npm run test:storage`), while this
--   SQL file safely verifies database catalog metadata, RLS state, helper
--   functions, and policies in read-only mode.
--
-- Execution Status:
--   * Safe for execution in Supabase SQL Editor (zero INSERT/UPDATE/DELETE).
--   * Authored locally; NOT executed remotely by the agent.
-- =============================================================================

DO $$
DECLARE
  v_bucket_public boolean;
  v_file_size_limit bigint;
  v_allowed_mimes text[];
  v_rls_enabled boolean;
  v_helper_oid oid;
  v_helper_secdef boolean;
  v_helper_config text[];
  v_cur_org_oid oid;
  v_policy_count integer;
  v_unwanted_public_policies integer;
  v_rec record;
BEGIN
  -- ---------------------------------------------------------------------------
  -- 1. VERIFY BUCKET CONFIGURATION (`storage.buckets`)
  -- ---------------------------------------------------------------------------
  SELECT public, file_size_limit, allowed_mime_types
  INTO v_bucket_public, v_file_size_limit, v_allowed_mimes
  FROM storage.buckets
  WHERE id = 'niprix-event-media';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CHECK FAILED: bucket "niprix-event-media" does not exist in storage.buckets';
  END IF;

  IF v_bucket_public IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'CHECK FAILED: bucket "niprix-event-media" must have public = true (found %)', v_bucket_public;
  END IF;

  IF v_file_size_limit IS DISTINCT FROM 5242880 THEN
    RAISE EXCEPTION 'CHECK FAILED: bucket "niprix-event-media" expected file_size_limit = 5242880 (found %)', v_file_size_limit;
  END IF;

  IF v_allowed_mimes IS NULL
     OR NOT (v_allowed_mimes @> ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]) THEN
    RAISE EXCEPTION 'CHECK FAILED: bucket "niprix-event-media" missing required MIME types image/jpeg, image/png, image/webp (found %)', v_allowed_mimes;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 2. VERIFY RLS IS ENABLED ON `storage.objects`
  -- ---------------------------------------------------------------------------
  SELECT c.relrowsecurity
  INTO v_rls_enabled
  FROM pg_class AS c
  INNER JOIN pg_namespace AS n
    ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage'
    AND c.relname = 'objects';

  IF v_rls_enabled IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'CHECK FAILED: Row-Level Security is not enabled on storage.objects';
  END IF;

  -- ---------------------------------------------------------------------------
  -- 3. VERIFY STORAGE HELPER FUNCTIONS & SECURITY SETTINGS
  -- ---------------------------------------------------------------------------
  SELECT p.oid, p.prosecdef, p.proconfig
  INTO v_helper_oid, v_helper_secdef, v_helper_config
  FROM pg_proc AS p
  INNER JOIN pg_namespace AS n
    ON n.oid = p.pronamespace
  WHERE n.nspname = 'app_private'
    AND p.proname = 'is_owned_event_media_path'
    AND pg_get_function_identity_arguments(p.oid) = 'object_name text';

  IF v_helper_oid IS NULL THEN
    RAISE EXCEPTION 'CHECK FAILED: helper function app_private.is_owned_event_media_path(text) does not exist';
  END IF;

  IF v_helper_secdef IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'CHECK FAILED: app_private.is_owned_event_media_path(text) must be SECURITY DEFINER';
  END IF;

  IF v_helper_config IS NULL OR NOT EXISTS (
    SELECT 1
    FROM unnest(v_helper_config) AS cfg
    WHERE cfg ~ '^search_path=(""|)$'
  ) THEN
    RAISE EXCEPTION 'CHECK FAILED: app_private.is_owned_event_media_path(text) must lock search_path = '''' (found %)', v_helper_config;
  END IF;

  IF NOT has_function_privilege('authenticated', v_helper_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'CHECK FAILED: authenticated role lacks EXECUTE on app_private.is_owned_event_media_path(text)';
  END IF;

  IF has_function_privilege('anon', v_helper_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'CHECK FAILED: anon role must NOT have EXECUTE on app_private.is_owned_event_media_path(text)';
  END IF;

  SELECT p.oid
  INTO v_cur_org_oid
  FROM pg_proc AS p
  INNER JOIN pg_namespace AS n
    ON n.oid = p.pronamespace
  WHERE n.nspname = 'app_private'
    AND p.proname = 'current_organization_id'
    AND pg_get_function_identity_arguments(p.oid) = '';

  IF v_cur_org_oid IS NULL THEN
    RAISE EXCEPTION 'CHECK FAILED: helper function app_private.current_organization_id() does not exist';
  END IF;

  -- ---------------------------------------------------------------------------
  -- 4. VERIFY FOUR STORAGE POLICIES, COMMANDS, ROLES & EXPRESSIONS
  -- ---------------------------------------------------------------------------
  SELECT count(*)
  INTO v_policy_count
  FROM pg_policies
  WHERE schemaname = 'storage'
    AND tablename = 'objects'
    AND policyname IN (
      'niprix_media_owner_select',
      'niprix_media_owner_insert',
      'niprix_media_owner_update',
      'niprix_media_owner_delete'
    );

  IF v_policy_count <> 4 THEN
    RAISE EXCEPTION 'CHECK FAILED: expected 4 NIPRIX storage policies on storage.objects, found %', v_policy_count;
  END IF;

  FOR v_rec IN
    SELECT *
    FROM (
      VALUES
        ('niprix_media_owner_select', 'SELECT', true,  false),
        ('niprix_media_owner_insert', 'INSERT', false, true),
        ('niprix_media_owner_update', 'UPDATE', true,  true),
        ('niprix_media_owner_delete', 'DELETE', true,  false)
    ) AS expected(policy_name, expected_cmd, needs_using, needs_with_check)
  LOOP
    DECLARE
      v_actual record;
    BEGIN
      SELECT cmd, roles, qual, with_check
      INTO v_actual
      FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = v_rec.policy_name;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'CHECK FAILED: missing policy %', v_rec.policy_name;
      END IF;

      IF v_actual.cmd IS DISTINCT FROM v_rec.expected_cmd THEN
        RAISE EXCEPTION 'CHECK FAILED: policy % expected cmd %, got %', v_rec.policy_name, v_rec.expected_cmd, v_actual.cmd;
      END IF;

      IF v_actual.roles IS DISTINCT FROM ARRAY['authenticated']::name[] THEN
        RAISE EXCEPTION 'CHECK FAILED: policy % expected roles {authenticated}, got %', v_rec.policy_name, v_actual.roles;
      END IF;

      IF v_rec.needs_using AND v_actual.qual IS NULL THEN
        RAISE EXCEPTION 'CHECK FAILED: policy % must define a USING expression', v_rec.policy_name;
      END IF;

      IF v_rec.needs_with_check AND v_actual.with_check IS NULL THEN
        RAISE EXCEPTION 'CHECK FAILED: policy % must define a WITH CHECK expression', v_rec.policy_name;
      END IF;
    END;
  END LOOP;

  -- Ensure no broad anon/public policy targets niprix-event-media
  SELECT count(*)
  INTO v_unwanted_public_policies
  FROM pg_policies
  WHERE schemaname = 'storage'
    AND tablename = 'objects'
    AND (
      coalesce(qual, '') ILIKE '%niprix-event-media%'
      OR coalesce(with_check, '') ILIKE '%niprix-event-media%'
    )
    AND (
      'anon' = ANY (roles)
      OR 'public' = ANY (roles)
    );

  IF v_unwanted_public_policies <> 0 THEN
    RAISE EXCEPTION 'CHECK FAILED: found % anon/public policy(ies) referencing niprix-event-media on storage.objects', v_unwanted_public_policies;
  END IF;

  RAISE NOTICE 'ALL READ-ONLY STORAGE POLICY CHECKS PASSED for bucket niprix-event-media.';
END $$;

-- Read-only visual inspection tables for Supabase SQL Editor output
SELECT
  id AS bucket_id,
  public,
  file_size_limit,
  allowed_mime_types
FROM storage.buckets
WHERE id = 'niprix-event-media';

SELECT
  policyname,
  cmd,
  roles,
  permissive
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND policyname LIKE 'niprix_media_%'
ORDER BY policyname;
