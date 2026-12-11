# NIPRIX Event Management — Database Security & RLS Architecture

Security specifications for:
- [`supabase/migrations/20261210000200_enable_rls_and_auth_trigger.sql`](../supabase/migrations/20261210000200_enable_rls_and_auth_trigger.sql)
- [`supabase/migrations/20261210000300_storage_policies.sql`](../supabase/migrations/20261210000300_storage_policies.sql)
- [`supabase/migrations/20261210000400_restore_private_registration_grants.sql`](../supabase/migrations/20261210000400_restore_private_registration_grants.sql)
- Storage configuration reference: [`docs/STORAGE_SETUP.md`](./STORAGE_SETUP.md)

> **Execution Status**: Migrations are authored locally and checked into the repository for manual review before running against Supabase. Nothing in this document has been executed remotely from the workspace during Part 3.

---

## 1. Organization Isolation

- Every organizer tenant boundary is anchored strictly to **`auth.uid()`** and **`public.organizations.owner_user_id`**.
- Browser clients **never** dictate tenant authorization via supplied `organization_id` values:
  - `events` `INSERT` and `UPDATE` policies enforce `organization_id = app_private.current_organization_id()` in `WITH CHECK`.
  - Child resources (`event_pages`, `event_sections`, `registration_forms`, `registration_fields`, `ticket_categories`, `registrations`, `registration_answers`) verify ownership up the foreign-key chain to `organizations.owner_user_id = (SELECT auth.uid())`.
- Authenticated **active** owners (`organizations.status = 'active'`) can:
  - View and update allowed profile columns on their own `organizations` row.
  - Create, view, update, and delete their own `events`, `event_pages`, `event_sections`, `registration_forms`, `registration_fields`, and `ticket_categories`.
  - View (`SELECT` only) `registrations` and `registration_answers` belonging to their own events.
- **Inactive & Suspended Organizations (`status IN ('inactive', 'suspended')`)**:
  - Owners retain `SELECT` access to their own `organizations` row so they can inspect their account status (`status` itself cannot be modified by the owner due to column-level grants).
  - Inactive or suspended organizations cannot create, view (via owner policies), update, or delete events, pages, sections, forms, fields, tickets, or participant records, and their published events are automatically hidden from public (`anon` / `authenticated`) queries.

---

## 2. Public Event Access

Anonymous (`anon`) and authenticated (`authenticated`) visitors can read public event surfaces **only** under strict visibility and window rules:

| Table | Public Read Condition |
|---|---|
| `events` | `status = 'published'` and owning organization has `status = 'active'` |
| `event_pages` | Parent event has `status = 'published'` and owning organization has `status = 'active'` |
| `event_sections` | `is_visible = true`, parent event has `status = 'published'`, and owning organization has `status = 'active'` |
| `registration_forms` | `is_active = true`, parent event has `status = 'published'`, owning org is `'active'`, `registration_open = true`, and `now()` is within `events.registration_start_at` .. `events.registration_end_at` |
| `registration_fields` | `is_enabled = true`, parent form `is_active = true`, and parent event is published, owned by an `'active'` org, open, and within its valid registration window |
| `ticket_categories` | `is_active = true`, parent event has `status = 'published'`, owning org is `'active'`, `registration_open = true`, and `now()` is within `COALESCE(ticket_categories.registration_start_at, events.registration_start_at)` .. `COALESCE(ticket_categories.registration_end_at, events.registration_end_at)` |

Draft, cancelled, hidden, disabled, or closed-window records are never exposed to `anon` or non-owning `authenticated` users.

---

## 3. Private Participant & Organization Data

The following tables are **never** exposed to `anon` or cross-tenant `authenticated` users:

- `public.organizations` — Private to the owning `auth.uid()`.
- `public.registrations` — Private to the owning event's organization (`SELECT` only).
- `public.registration_answers` — Private to the owning event's organization (`SELECT` only).

`anon` holds **zero** SQL privileges (`REVOKE ALL`) on all three private tables, and no public `SELECT`, `INSERT`, `UPDATE`, or `DELETE` policies exist on them.

---

## 4. Private Schema & Non-Recursive Helper Functions

All ownership and status helper functions reside in the non-exposed **`app_private`** schema (excluded from PostgREST's exposed schemas):

- `app_private.is_organization_active(target_organization_id uuid) -> boolean` (`anon, authenticated`)
- `app_private.current_organization_id() -> uuid` (`authenticated` only; requires `status = 'active'`)
- `app_private.is_event_owner(target_event_id uuid) -> boolean` (`authenticated` only; requires `status = 'active'`)
- `app_private.is_event_page_owner(target_page_id uuid) -> boolean` (`authenticated` only; requires `status = 'active'`)
- `app_private.is_registration_form_owner(target_form_id uuid) -> boolean` (`authenticated` only; requires `status = 'active'`)
- `app_private.is_registration_owner(target_registration_id uuid) -> boolean` (`authenticated` only; requires `status = 'active'`)
- `app_private.is_owned_event_media_path(object_name text) -> boolean` (`authenticated` only; validates active org folder, `branding` / `events/{uuid}` layout, and `public.events` ownership)

**Security Properties**:
- `SECURITY DEFINER` with `SET search_path = ''` and fully schema-qualified table references (`public.*`).
- Uses `(SELECT auth.uid())` so PostgreSQL evaluates `auth.uid()` once per statement (`InitPlan`) rather than per row.
- Queries `public.organizations` and parent tables directly under definer privileges, preventing recursive RLS policy evaluation loops and allowing `anon` public policies to verify `organizations.status = 'active'` without granting `anon` any direct `SELECT` privilege on `public.organizations`.
- `REVOKE ALL` from `PUBLIC`; `EXECUTE` on ownership helpers is granted strictly to `authenticated`, while `is_organization_active(uuid)` (which returns only a boolean) is granted to `anon, authenticated` for public RLS checks.

---

## 5. Auth Signup Trigger (`auth.users` → `public.organizations`)

- Trigger: `on_auth_user_created_create_organization` (`AFTER INSERT ON auth.users`).
- Function: `app_private.handle_new_user_organization()` (`SECURITY DEFINER`, `SET search_path = ''`, execution revoked from `PUBLIC`, `anon`, and `authenticated`).
- Field Mapping:
  - `owner_user_id` ← `NEW.id`
  - `email` ← trimmed `NEW.email` (with safe fallback if omitted in test fixtures)
  - `organization_name` ← trimmed `raw_user_meta_data ->> 'organization_name'`, falling back safely to `full_name`, `<email-prefix> Events`, or `'NIPRIX Organization'` so `NOT NULL` and non-blank checks always hold.
  - `phone` ← optional `raw_user_meta_data ->> 'phone'`
  - `description` ← optional `raw_user_meta_data ->> 'description'`
- Uses `ON CONFLICT (owner_user_id) DO NOTHING` for idempotency.
- **Authorization Rule**: `raw_user_meta_data` / `user_metadata` is used solely to seed initial profile text and is **never** used to authorize access.

---

## 6. Privileges & Grants Matrix

RLS alone is never relied on by itself—table privileges are explicitly locked down first:

| Table | `PUBLIC` | `anon` | `authenticated` |
|---|---|---|---|
| `organizations` | None | None | `SELECT`, `UPDATE (organization_name, email, phone, description, logo_path)` |
| `events` | None | `SELECT` | `SELECT, INSERT, UPDATE, DELETE` |
| `event_pages` | None | `SELECT` | `SELECT, INSERT, UPDATE, DELETE` |
| `event_sections` | None | `SELECT` | `SELECT, INSERT, UPDATE, DELETE` |
| `registration_forms` | None | `SELECT` | `SELECT, INSERT, UPDATE, DELETE` |
| `registration_fields` | None | `SELECT` | `SELECT, INSERT, UPDATE, DELETE` |
| `ticket_categories` | None | `SELECT` | `SELECT, INSERT, UPDATE, DELETE` |
| `registrations` | None | None | `SELECT` |
| `registration_answers` | None | None | `SELECT` |

**Privilege-Escalation Protections & Data API Exposure Note**:
- Column-level `UPDATE` on `organizations` prevents owners from modifying `id`, `owner_user_id`, `status`, or `created_at` via the Data API.
- Neither `anon` nor `authenticated` has `INSERT`, `UPDATE`, or `DELETE` privileges on `organizations`, `registrations`, or `registration_answers`.
- **Why `registrations` and `registration_answers` Have `SELECT`-Only Authenticated Access Despite Data API Exposure**:
  - `public.registrations` and `public.registration_answers` remain exposed in Supabase Data API (`public` schema) so **authenticated** organization owners can query participant lists and form responses in the organizer dashboard under `registrations_owner_select` and `registration_answers_owner_select` RLS policies.
  - However, enabling tables in Supabase Data API Settings can trigger PostgreSQL default/API privilege grants (such as restoring `INSERT`, `UPDATE`, or `DELETE` to `anon`, `authenticated`, or `PUBLIC`).
  - Public and direct client writes to `registrations` and `registration_answers` are strictly prohibited because attendee registration must validate event/ticket capacity, registration windows, and server-derived field snapshots atomically on the server (using `service_role` or a dedicated `SECURITY DEFINER` RPC).
  - Migration [`20261210000400_restore_private_registration_grants.sql`](../supabase/migrations/20261210000400_restore_private_registration_grants.sql) revokes `ALL PRIVILEGES` from `PUBLIC, anon, authenticated` on both tables and grants `SELECT` exclusively to `authenticated`, while leaving `service_role`, RLS policies, triggers, and all other seven tables intact.
- **Privilege Verification Query** (read-only):
  ```sql
  SELECT
    t.table_name,
    r.role_name,
    has_table_privilege(r.role_name, 'public.' || t.table_name, 'SELECT') AS can_select,
    has_table_privilege(r.role_name, 'public.' || t.table_name, 'INSERT') AS can_insert,
    has_table_privilege(r.role_name, 'public.' || t.table_name, 'UPDATE') AS can_update,
    has_table_privilege(r.role_name, 'public.' || t.table_name, 'DELETE') AS can_delete
  FROM (VALUES ('registrations'), ('registration_answers')) AS t(table_name)
  CROSS JOIN (VALUES ('anon'), ('authenticated')) AS r(role_name)
  ORDER BY t.table_name, r.role_name;
  ```

---

## 7. Complete RLS Policy Inventory

| Table | Policy Name | Command | Role(s) | Purpose |
|---|---|---|---|---|
| `organizations` | `organizations_owner_select` | `SELECT` | `authenticated` | Owner views own organization |
| `organizations` | `organizations_owner_update` | `UPDATE` | `authenticated` | Owner updates own organization (restricted columns) |
| `events` | `events_public_select_published` | `SELECT` | `anon, authenticated` | Public reads published events |
| `events` | `events_owner_select` | `SELECT` | `authenticated` | Owner reads own draft/published/cancelled events |
| `events` | `events_owner_insert` | `INSERT` | `authenticated` | Owner creates events only for own org |
| `events` | `events_owner_update` | `UPDATE` | `authenticated` | Owner updates own events; cannot reassign org |
| `events` | `events_owner_delete` | `DELETE` | `authenticated` | Owner deletes own events (blocked by FK if registrations exist) |
| `event_pages` | `event_pages_public_select_published` | `SELECT` | `anon, authenticated` | Public reads landing pages of published events |
| `event_pages` | `event_pages_owner_select` / `insert` / `update` / `delete` | `SELECT` / `INSERT` / `UPDATE` / `DELETE` | `authenticated` | Owner manages landing pages of own events |
| `event_sections` | `event_sections_public_select_visible` | `SELECT` | `anon, authenticated` | Public reads visible sections of published events |
| `event_sections` | `event_sections_owner_select` / `insert` / `update` / `delete` | `SELECT` / `INSERT` / `UPDATE` / `DELETE` | `authenticated` | Owner manages sections of own event pages |
| `registration_forms` | `registration_forms_public_select_open` | `SELECT` | `anon, authenticated` | Public reads active forms of published, open-window events |
| `registration_forms` | `registration_forms_owner_select` / `insert` / `update` / `delete` | `SELECT` / `INSERT` / `UPDATE` / `DELETE` | `authenticated` | Owner manages registration forms of own events |
| `registration_fields` | `registration_fields_public_select_open` | `SELECT` | `anon, authenticated` | Public reads enabled fields of active, open-window forms |
| `registration_fields` | `registration_fields_owner_select` / `insert` / `update` / `delete` | `SELECT` / `INSERT` / `UPDATE` / `DELETE` | `authenticated` | Owner manages fields of own registration forms |
| `ticket_categories` | `ticket_categories_public_select_open` | `SELECT` | `anon, authenticated` | Public reads active tickets inside valid effective window |
| `ticket_categories` | `ticket_categories_owner_select` / `insert` / `update` / `delete` | `SELECT` / `INSERT` / `UPDATE` / `DELETE` | `authenticated` | Owner manages ticket tiers of own events |
| `registrations` | `registrations_owner_select` | `SELECT` | `authenticated` | Owner reads registrations for own events only |
| `registration_answers` | `registration_answers_owner_select` | `SELECT` | `authenticated` | Owner reads answer snapshots for own events only |
| `storage.objects` | `niprix_media_owner_select` | `SELECT` | `authenticated` | Active owner lists objects inside own org folder (`niprix-event-media`) |
| `storage.objects` | `niprix_media_owner_insert` | `INSERT` | `authenticated` | Active owner uploads only inside `organizations/{org_id}/(branding\|events/{uuid})/*` |
| `storage.objects` | `niprix_media_owner_update` | `UPDATE` | `authenticated` | Active owner updates own objects (`USING` + `WITH CHECK` prevent cross-org moves) |
| `storage.objects` | `niprix_media_owner_delete` | `DELETE` | `authenticated` | Active owner deletes only own org objects |

---

## 7A. Storage Bucket Security (`niprix-event-media`)

- **Public Downloads**: The `niprix-event-media` bucket is manually configured as `public = true` (5 MB max, `image/jpeg`, `image/png`, `image/webp`), allowing visitors to download assets via public object URLs without granting `anon` `SELECT`/listing access on `storage.objects`.
- **Path & Status Enforcement**: All `storage.objects` policies verify `bucket_id = 'niprix-event-media'` and `app_private.is_owned_event_media_path(name)`, which uses `storage.foldername(name)` and `app_private.current_organization_id()` to restrict access to active owners and approved `branding` / `events/{event_id}` paths. See [`docs/STORAGE_SETUP.md`](./STORAGE_SETUP.md) for full details.

---

## 8. Future Secure Registration Strategy

Public participant registration will **not** use direct client `INSERT` access on `registrations` or `registration_answers`. Instead, a future phase will implement a dedicated server-side Route Handler / transactional PostgreSQL `SECURITY DEFINER` RPC that:

1. Verifies the event is `published`, `registration_open = true`, and within valid event & ticket registration windows.
2. Locks or atomically checks `events.max_capacity` and `ticket_categories.quantity` (preventing overselling under concurrent submissions).
3. Verifies every submitted `registration_field_id` belongs to the event's active `registration_forms` record and validates required/type rules on the server.
4. Generates a unique `registration_code`, inserts into `registrations`, and records immutable field snapshots in `registration_answers`.

---

## 9. Verification & Test Distinction

- **Static Review & App Build (Verified in Part 3)**: Migration SQL syntax, schema consistency, ESLint, TypeScript (`tsc --noEmit`), and Next.js production build (`npm run build`) were verified locally.
- **Database & Storage Execution Tests ([`database_rls.test.sql`](../supabase/tests/database_rls.test.sql) & [`storage_policies.test.sql`](../supabase/tests/storage_policies.test.sql)) — Pending Remote/Local DB Execution**:
  - `database_rls.test.sql` covers the `auth.users` signup trigger, `anon` read/write boundaries, cross-organization isolation, and `inactive`/`suspended` enforcement inside a rollback transaction.
  - `storage_policies.test.sql` covers anonymous upload blocking, public bucket read configuration, active owner upload/listing/update/delete inside `branding` & `events/{uuid}` folders, cross-organization upload/update/delete blocking, invalid subfolder blocking, and inactive/suspended organization upload blocking. Both files should also be verified end-to-end with two real authenticated Supabase sessions once migrations are applied.

---

## 8. Public Event Availability RPC (`20261210000500_public_event_availability_rpc.sql`)

To render live remaining-seat counts on the public `/event/[slug]` page without granting anonymous visitors any `SELECT` access on `public.registrations`, `public.registration_answers`, or `public.organizations`:

- Function: `public.get_public_event_ticket_summary(target_slug text)`
- Security attributes: `STABLE`, `SECURITY DEFINER`, `SET search_path = ''`, `REVOKE ALL FROM PUBLIC, anon, authenticated`, `GRANT EXECUTE TO anon, authenticated`.
- Strict constraints inside the function:
  1. Accepts a single valid lowercase slug matching `^[a-z0-9]+(?:-[a-z0-9]+)*$` (prevents enumeration or wildcard scans).
  2. Verifies `events.status = 'published'` AND `organizations.status = 'active'` — returns zero rows for draft, cancelled, nonexistent, or inactive/suspended organization events.
  3. Returns only active ticket categories (`is_active = true`) alongside non-cancelled aggregate registration counts (`status <> 'cancelled'`), organization public name, and optional logo path.
  4. Never selects or exposes participant names, emails, phones, registration codes, answer JSONB, or private organization metadata.

---

## 9. Atomic Public Registration, Idempotency & Confirmation Security (`20261210000600_atomic_registration_and_confirmation.sql`)

**Migration Application Dependency**: Apply `20261210000500_public_event_availability_rpc.sql` first, followed by `20261210000600_atomic_registration_and_confirmation.sql` in the Supabase SQL Editor.

- **Atomic Seat Reservation (`public.submit_public_registration`)**:
  - Locks `public.events` (`FOR UPDATE`) first and `public.ticket_categories` (`FOR UPDATE`) second in strict deadlock-free order.
  - Verifies `events.status = 'published'`, `organizations.status = 'active'`, `registration_open = true`, authoritative `now()` windows, active ticket status, event capacity ceiling, ticket category capacity, and active form field ownership/options inside the transaction.
  - Rejects disabled, archived, or foreign `registration_field_id` values and derives `field_key`/`field_label`/`field_type` snapshots strictly from the database.
- **Idempotency & Concurrency**: Partial unique index `(event_id, idempotency_key)` prevents double-clicks and browser/network retries from reserving a second seat or duplicating answers.
- **Zero Public Table Grants & Zero-PII Confirmation**:
  - Anonymous visitors still have zero `SELECT`/`INSERT`/`UPDATE`/`DELETE` privileges on `public.registrations`, `public.registration_answers`, `public.registration_email_deliveries`, and `public.registration_rate_limits`.
  - `public.get_public_registration_confirmation(p_slug, p_confirmation_token)` requires a valid published slug and matching 64-character CSPRNG token and returns only sanitized pass/event details (never participant email, phone, or custom form answers).
  - `public.registration_rate_limits` stores SHA-256 fingerprints only (never raw IP addresses).

---

## 10. Database-Level Registration Validation Hardening (`20261211000700_harden_registration_rpc_validation.sql`)

Apply **after** `20261210000500` and `20261210000600`. Updates `public.submit_public_registration` (preserving `SECURITY DEFINER`, `SET search_path = ''`, ordered `FOR UPDATE` locks, and exact grants) so direct PostgREST RPC callers cannot bypass custom field validation rules:

- Enforces valid email address formatting for `email` fields and international digit-count bounds (`7`–`15` digits) for `phone` fields.
- Enforces finite floating-point parsing plus optional `validation_rules.min` / `max` bounds on `number` fields.
- Enforces strict `YYYY-MM-DD` real calendar date checks on `date` fields.
- Enforces optional `validation_rules.minLength` / `maxLength` bounds on `short_text` and `long_text` fields.

## Part 12 Participant Management & CSV Export Security

- `/dashboard/participants`, `/dashboard/events/[eventId]/participants`, `getParticipantDetailAction`, and `/api/dashboard/participants/export` use only the authenticated session-scoped Supabase SSR server client (`@supabase/ssr`), never `service_role`.
- Both `getOrganizationParticipantsWorkspaceData()` and `getEventParticipantsWorkspaceData()` verify `auth.uid()`, confirm an active row in `public.organizations`, and scope every event, ticket category, registration, email delivery, and registration answer query to the organization's owned `events.id` list plus PostgreSQL RLS.
- `getParticipantDetailAction()` never selects or returns `registrations.confirmation_token`, `registrations.idempotency_key`, or raw `registration_email_deliveries.error_message` internals; it exposes only attendee fields, sanitized delivery status/attempt metadata, and immutable `registration_answers` snapshots (`field_key`, `field_label`, `field_type`, `answer`, including archived fields where `registration_field_id IS NULL`).
- `/api/dashboard/participants/export` streams at most `MAX_CSV_EXPORT_ROWS = 5000` rows in `500`-row chunks (`CSV_EXPORT_BATCH_SIZE`), rejects oversized filtered exports explicitly with HTTP `422` rather than truncating silently, applies RFC-4180 quoting and leading-character formula sanitization (`'`), and sets `X-Content-Type-Options: nosniff` + `Cache-Control: no-store`.

---

## 11. Private Participant Form Uploads (`20261211000800_bonus_media_templates_uploads.sql`)

- Bucket `niprix-participant-uploads` (`public = false`, max 5 MB, MIME allowlist `application/pdf`, `image/jpeg`, `image/png`, `image/webp`) isolates attendee documents from public event media (`niprix-event-media`).
- **Rate-Limited Upload Slot Reservation (`reserve_participant_upload_slot`)**:
  - Invoked via Next.js Server Action `reserveParticipantUploadSlotAction()` using a trusted SHA-256 request header fingerprint (`computeRequesterFingerprint`).
  - Limits visitors to **10** upload slots per **15 minutes** per event (`upload:{event_id}:{fingerprint}`) and **250** total upload slots per **1 hour** per event (`upload_ev:{event_id}`) inside `public.registration_rate_limits` (zero `anon` direct table privileges).
  - Mints a short-lived (`15` minute) single-use `upload_uuid` (`upload_slot:{event_id}:{upload_uuid}`, `attempt_count = 1`).
- **Visitor Upload Boundary (`niprix_participant_uploads_visitor_insert`)**: Anonymous/public visitors can only `INSERT` when `app_private.can_visitor_upload_registration_file(name)` confirms:
  1. Path length `<= 500`, clean filename (`^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$`), zero traversal, and valid UUID segments checked safely via `CASE WHEN ... ~* ...` **before** any `::uuid` conversion (never throwing `22P02` on malformed paths).
  2. Target event is `published`, `registration_open = true`, owned by an `active` organization, within valid registration windows, with an active registration form containing at least one enabled `'file'` field.
  3. An unexpired single-use `upload_slot` (`attempt_count = 1`) exists and zero objects already reside inside that slot folder (`1` slot = `1` file).
- **Authoritative Server-Side Registration File Verification (`submit_public_registration`)**:
  - Validates whole-integer `sizeBytes` and `maxFileSizeMb` (`1`–`5` MB) inside numeric `EXCEPTION` handlers (no uncaught `22P02`/`22003` errors).
  - Verifies the exact object exists inside `storage.objects` (`bucket_id = 'niprix-participant-uploads'`), confirms authoritative object size and MIME type match, blocks reuse of any `path` across registrations (backed by `registration_answers_unique_file_path_idx`), and consumes the `upload_slot` (`attempt_count = 2`).
- **Zero Anonymous Reads / Modifications**: `anon` receives **zero** `SELECT`, `UPDATE`, or `DELETE` policies on `niprix-participant-uploads` objects.
- **Organizer Signed Downloads**: Only active organization owners (`app_private.is_owned_participant_upload_path(name)`) can read objects inside their own organization's event registration folders via short-lived 60-second signed URLs generated in `getParticipantFileSignedUrlAction()` (zero `service_role`).

---

## 12. Platform Admin Governance, Event Moderation & Public Reports (`20261211000900_platform_admin_moderation_audit.sql`)

- **Transaction & Ordering Safety (`000500`–`000900`)**:
  - Every pending migration is wrapped in `BEGIN; ... COMMIT;` and opens with a `DO $$ ... END $$;` prerequisite and downgrade-prevention check enforcing `000500` → `000600` → `000700` → `000800` → `000900`.
- **Strict Privilege Separation**:
  - `public.platform_admins` permits `SELECT` only on a user's own active admin row (`user_id = auth.uid() AND is_active = true`). No public admin signup exists; operators are provisioned manually via SQL.
  - All `/admin/*` UI routes verify `requirePlatformAdminContext()` on the server via `@supabase/ssr` before loading or rendering any platform data.
- **Trigger-Protected Event Moderation (`app_private.protect_event_moderation_columns()`)**:
  - `EXECUTE` on `app_private.protect_event_moderation_columns()` is revoked from `PUBLIC`, `anon`, and `authenticated`.
  - Rejects any direct or forged (`SET LOCAL app.admin_rpc = 'true'`) tenant-owner attempt to alter `moderation_status`, `moderation_reason`, `moderated_at`, or `moderated_by_user_id`, OR to set `registration_open = true` when `OLD.moderation_status = 'taken_down'` (`SQLSTATE 42501`), allowing changes only when **both** `app.admin_rpc = 'true'` AND `app_private.is_platform_admin()` hold (or in a non-JWT direct `postgres`/`supabase_admin` SQL session).
  - `admin_moderate_event` resets `app.admin_rpc = ''` immediately after updating `public.events`.
  - Refreshes `events_public_select_published`, `get_public_event_ticket_summary`, `can_visitor_upload_registration_file`, `reserve_participant_upload_slot`, and `submit_public_registration` (with explicit `REVOKE ALL; GRANT EXECUTE TO anon, authenticated;`) so taken-down events are hidden publicly and block all new uploads and registrations immediately.
  - **Existing Attendee Pass Policy**: `get_public_registration_confirmation(p_slug, p_confirmation_token)` intentionally preserves read access for previously registered attendees holding a valid 32–64 hex token while `e.status = 'published'` and `o.status = 'active'` (exposing zero PII and zero participant files, and zero ability to create new registrations).
- **Rate-Limited Visitor Event Reporting & Atomic Report Review**:
  - `public.event_reports` grants zero direct table `SELECT`/`INSERT`/`UPDATE`/`DELETE` privileges to `anon`. Public submissions run strictly through `public.submit_public_event_report` (max 5 reports per 30 minutes per SHA-256 fingerprint).
  - `public.admin_review_event_report` caps `p_notes` at `500` characters, restricts `p_take_down_event = true` to `p_status = 'resolved'`, validates takedown reason length (`3`–`500` chars) upfront, wraps report + takedown updates in an atomic subtransaction rolling back on `admin_moderate_event` failure, and records an accurate `took_down_event` flag in `public.admin_audit_logs`.
- **Pending Security Verification**:
  - Local static/structural and helper checks run via `npm run test:migrations` (`scripts/test-migration-security.mjs`).
  - Full live PostgreSQL behavioral assertions for `000500`–`000900` are authored in [`supabase/tests/pending_migrations_security.test.sql`](../supabase/tests/pending_migrations_security.test.sql) (transactional `BEGIN; ... ROLLBACK;`) and await execution on a staging/branched PostgreSQL instance once `000500`–`000900` are applied (never run against production without approval).
