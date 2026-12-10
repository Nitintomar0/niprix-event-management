-- =============================================================================
-- NIPRIX Event Management — Storage RLS Policies (`niprix-event-media`)
-- Migration: 20261210000300_storage_policies.sql
--
-- Preconditions (configured manually in Supabase Storage):
--   - Bucket ID: `niprix-event-media`
--   - Public: true (enables direct public URL downloads without anon listing)
--   - Max file size: 5 MB
--   - Allowed MIME types: image/jpeg, image/png, image/webp
--
-- Scope:
--   Configures four separate RLS policies (SELECT, INSERT, UPDATE, DELETE) on
--   `storage.objects` for `niprix-event-media`:
--     - Public URL downloads work through the public bucket configuration.
--     - Authenticated active organization owners can list, upload, update,
--       and delete objects strictly inside their own organization prefix:
--         organizations/{organization_id}/branding/<file>
--         organizations/{organization_id}/events/{event_id}/<file>
--     - Inactive/suspended organizations and anonymous users have no write or
--       listing access on `storage.objects`.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. STORAGE PATH VALIDATION HELPER
-- Validates that `object_name` sits strictly inside the caller's active
-- organization folder (`app_private.current_organization_id()`) and conforms
-- to one of the two approved folder layouts:
--   - organizations/{organization_id}/branding/{filename}
--   - organizations/{organization_id}/events/{event_id}/{filename}
--
-- For event media paths, queries `public.events` to verify that `{event_id}`
-- exists and belongs to the authenticated caller's active organization.
-- Uses `storage.foldername(name)` and `app_private.current_organization_id()`.
-- Stored in non-exposed `app_private` schema with fixed `search_path = ''`.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_private.is_owned_event_media_path(object_name text)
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
      AND ctx.folders[1] = 'organizations'
      AND ctx.folders[2] = ctx.active_org_id::text
      AND (
        (
          array_length(ctx.folders, 1) = 3
          AND ctx.folders[3] = 'branding'
        )
        OR (
          array_length(ctx.folders, 1) = 4
          AND ctx.folders[3] = 'events'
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
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION app_private.is_owned_event_media_path(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_owned_event_media_path(text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. STORAGE.OBJECTS RLS POLICIES FOR `niprix-event-media`
-- Bucket is public (`public = true`), so public visitors download assets via
-- direct public object URLs without needing `anon` SELECT/listing privileges.
-- Separate policies enforce strict active-organization isolation for CRUD.
-- -----------------------------------------------------------------------------

-- SELECT: Authenticated active organization owners can list/read only their own objects
CREATE POLICY niprix_media_owner_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'niprix-event-media'
    AND app_private.is_owned_event_media_path(name)
  );

-- INSERT: Authenticated active organization owners can upload only inside their own org paths
CREATE POLICY niprix_media_owner_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'niprix-event-media'
    AND app_private.is_owned_event_media_path(name)
  );

-- UPDATE: Authenticated active organization owners can update only their own org objects
-- Both USING and WITH CHECK prevent moving files into another organization's path or bucket
CREATE POLICY niprix_media_owner_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'niprix-event-media'
    AND app_private.is_owned_event_media_path(name)
  )
  WITH CHECK (
    bucket_id = 'niprix-event-media'
    AND app_private.is_owned_event_media_path(name)
  );

-- DELETE: Authenticated active organization owners can delete only their own org objects
CREATE POLICY niprix_media_owner_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'niprix-event-media'
    AND app_private.is_owned_event_media_path(name)
  );
