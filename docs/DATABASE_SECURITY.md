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
