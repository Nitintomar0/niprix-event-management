-- =============================================================================
-- NIPRIX Event Management — Public Event Availability Summary RPC
-- Migration: 20261210000500_public_event_availability_rpc.sql
--
-- Scope:
--   Adds a narrowly scoped SECURITY DEFINER RPC `public.get_public_event_ticket_summary(text)`
--   so the anonymous public event page (`/event/[slug]`) can safely display:
--     1. Active organization public display name and optional logo path.
--     2. Authoritative non-cancelled registration counts for capacity checks.
--     3. Active ticket categories (`is_active = true`) and aggregate seat counts
--        without exposing `registrations`, `registration_answers`, or private
--        organization fields to `anon`.
--
-- Security Invariants:
--   - Exact single-slug lookup only (`^[a-z0-9]+(?:-[a-z0-9]+)*$`); prevents bulk enumeration.
--   - Strictly requires `e.status = 'published'` AND `o.status = 'active'`.
--   - Returns zero rows for draft, cancelled, unknown, or restricted-org slugs.
--   - Excludes inactive/archived ticket categories (`tc.is_active = true`).
--   - Counts only `status <> 'cancelled'` matching capacity occupancy rules.
--   - Never exposes participant PII, organizer credentials, or private columns.
--   - Fixed `SET search_path = ''`, schema-qualified identifiers, least-privilege GRANTs.
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regclass('public.organizations') IS NULL
    OR to_regclass('public.events') IS NULL
    OR to_regclass('public.ticket_categories') IS NULL
    OR to_regclass('public.registrations') IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM pg_proc AS p
      INNER JOIN pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'app_private'
        AND p.proname = 'is_organization_active'
    )
  THEN
    RAISE EXCEPTION 'Migration 20261210000500 requires baseline migrations 20261209000100 and 20261210000200 to be applied first.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'events'
      AND column_name = 'moderation_status'
  ) THEN
    RAISE EXCEPTION 'Migration 20261210000500 cannot overwrite newer moderation checks introduced by 20261211000900.';
  END IF;
END
$$;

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
    AND o.status = 'active'
  ORDER BY tc.sort_order ASC NULLS LAST, tc.created_at ASC NULLS LAST;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_event_ticket_summary(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_event_ticket_summary(text) TO anon, authenticated;

COMMENT ON FUNCTION public.get_public_event_ticket_summary(text) IS
  'Returns non-PII aggregate ticket counts and active public categories for a published event owned by an active organization. [migration:20261210000500]';

COMMIT;
