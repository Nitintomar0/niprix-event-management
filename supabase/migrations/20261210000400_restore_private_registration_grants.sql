-- =============================================================================
-- NIPRIX Event Management — Restore Least-Privilege Grants on Private Tables
-- Migration: 20261210000400_restore_private_registration_grants.sql
--
-- Root Cause Addressed:
--   Enabling table exposure in Supabase Data API Settings can re-apply broad
--   table privileges (including INSERT/UPDATE/DELETE for `anon`/`authenticated`),
--   overriding the least-privilege grants configured in migration
--   `20261210000200_enable_rls_and_auth_trigger.sql`.
--
-- Scope:
--   Restores strict SELECT-only access for `authenticated` and zero privileges
--   for `PUBLIC` and `anon` on:
--     - public.registrations
--     - public.registration_answers
--
-- Preserved Untouched:
--   - `service_role` privileges
--   - Grants on the other seven domain tables
--   - Row-Level Security (RLS) state and existing owner SELECT policies
--   - Storage bucket (`niprix-event-media`) and Storage policies
--   - All database triggers
-- =============================================================================

-- 1. public.registrations: revoke all client/public privileges, restore SELECT to authenticated only
REVOKE ALL PRIVILEGES ON TABLE public.registrations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.registrations TO authenticated;

-- 2. public.registration_answers: revoke all client/public privileges, restore SELECT to authenticated only
REVOKE ALL PRIVILEGES ON TABLE public.registration_answers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.registration_answers TO authenticated;
