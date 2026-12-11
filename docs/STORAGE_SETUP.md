# NIPRIX Event Management — Storage Architecture & Bucket Setup

Specification for Supabase Storage media management defined in [`supabase/migrations/20261210000300_storage_policies.sql`](../supabase/migrations/20261210000300_storage_policies.sql).

> **Execution Status**: Storage RLS policies and tests are authored locally for manual review before applying in Supabase. The bucket itself (`niprix-event-media`) was provisioned manually in Supabase Storage and is not recreated or modified by the migration.

---

## 1. Bucket Configuration

| Setting | Value | Notes |
|---|---|---|
| **Bucket ID** | `niprix-event-media` | Created manually in Supabase Storage |
| **Public** | `true` | Enables direct public CDN/object URL downloads |
| **Maximum File Size** | `5 MB` (`5242880` bytes) | Enforced by Supabase Storage bucket configuration |
| **Allowed MIME Types** | `image/jpeg`, `image/png`, `image/webp` | Enforced by Supabase Storage bucket configuration |

---

## 2. Canonical Object Paths

All objects stored in `niprix-event-media` must conform to one of two organization-scoped folder structures:

- **Organization Branding**:
  ```text
  organizations/{organization_id}/branding/{filename}
  ```
  Example: `organizations/11111111-1111-4111-8111-111111111111/branding/logo.webp`

- **Event Media (Banners & Logos)**:
  ```text
  organizations/{organization_id}/events/{event_id}/{filename}
  ```
  Example: `organizations/11111111-1111-4111-8111-111111111111/events/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/banner.webp`

**Path Validation Rules** (`app_private.is_owned_event_media_path(object_name text)`):
- Rejects empty names, trailing slashes, and `..` path traversal sequences.
- Requires `storage.foldername(name)[1] = 'organizations'`.
- Requires `storage.foldername(name)[2] = app_private.current_organization_id()::text` (which returns `NULL` unless the authenticated caller owns an `active` organization).
- Restricts subfolders to either:
  - `branding` (`array_length = 3`), or
  - `events/{event_uuid}` (`array_length = 4` with valid UUID in segment 4 **and** verified via `public.events` that `events.id = event_uuid` and `events.organization_id = app_private.current_organization_id()`).
- Rejects uploads referencing nonexistent events or events owned by another organization.

---

## 3. Public Download Behavior vs. Direct Listing

- **Public Bucket Configuration (`public = true`)**: `niprix-event-media` is marked public in `storage.buckets`, enabling Supabase Storage's public object gateway to serve files via public URLs (`/storage/v1/object/public/niprix-event-media/organizations/...`).
- **Anonymous Direct Listing Blocked**: **No `anon` `SELECT` policy is created on `storage.objects`**. Depending on default role grants, direct SQL `SELECT` or `storage.list()` calls as `anon` either fail with `insufficient_privilege` or return zero rows under RLS, preventing anonymous directory enumeration across tenant folders.
- **Public HTTP `GET` Verification Requirement**: SQL tests (`supabase/tests/storage_policies.test.sql`) verify only database-level `storage.buckets` configuration and `storage.objects` RLS/grants. They do **not** verify HTTP object delivery. After applying migrations and uploading a sample object, run a separate public URL HTTP `GET` smoke test against `/storage/v1/object/public/niprix-event-media/...`.

---

## 4. Owner-Only Upload, Listing, Update & Delete Policies

Four separate policies on `storage.objects` isolate every operation to authenticated **active** organization owners (`app_private.current_organization_id()`):

| Policy Name | Command | Role | Rule |
|---|---|---|---|
| `niprix_media_owner_select` | `SELECT` | `authenticated` | Owner lists/reads only objects under their active organization prefix |
| `niprix_media_owner_insert` | `INSERT` | `authenticated` | Owner uploads only inside `organizations/{org_id}/branding/*` or `organizations/{org_id}/events/{event_id}/*` |
| `niprix_media_owner_update` | `UPDATE` | `authenticated` | Enforces both `USING` and `WITH CHECK` on `niprix-event-media` and owned org path (blocks cross-tenant moves) |
| `niprix_media_owner_delete` | `DELETE` | `authenticated` | Owner deletes only objects inside their own active organization prefix |

---

## 5. Organization Isolation & Status Enforcement

- **Cross-Tenant Isolation**: Organization A can never list, upload, overwrite, move, or delete objects under Organization B's folder UUID because `storage.foldername(name)[2]` is compared against `app_private.current_organization_id()::text` derived from `auth.uid()`.
- **Inactive / Suspended Organizations**: `app_private.current_organization_id()` returns `NULL` when `organizations.status <> 'active'`, automatically blocking `SELECT` (listing), `INSERT`, `UPDATE`, and `DELETE` on `storage.objects`.
- **Anonymous Protection**: `anon` receives zero `INSERT`, `UPDATE`, `DELETE`, or `SELECT` (listing) policies on `storage.objects`.

---

## 6. Allowed Formats & Client Guidance (Upcoming UI Phase)

- Accepted formats: `image/jpeg`, `image/png`, `image/webp` up to `5 MB` per file.
- Store only relative object paths (`organizations/{org_id}/...`) in `organizations.logo_path`, `events.banner_path`, and `events.logo_path`, and derive public URLs via Supabase Storage helpers in application code.
- Because `events/{event_id}/` uploads verify that `public.events.id` exists and belongs to the active organization, the event record must be created before uploading event banner/logo files.
- File upload UI and client helpers will be implemented in a later phase.

---

## 7. Storage Integration Testing (`npm run test:storage`)

Supabase enforces the `protect_delete()` trigger on `storage.objects` to prevent direct SQL `DELETE` statements that would leave physical blobs orphaned in Storage. Because of this built-in protection, behavioral Storage policy verification **must** run through the real Supabase Storage API (`upload()`, `list()`, `move()`, `remove()`, and public URL HTTP `GET`) rather than direct SQL writes on `storage.objects`.

We split verification into two complementary checks:

1. **Behavioral Storage SDK Suite (`npm run test:storage` → [`scripts/test-storage-policies.mjs`](../scripts/test-storage-policies.mjs))**
   - Uses `@supabase/supabase-js` with separate clients for **Owner A**, **Owner B**, and an **anonymous visitor**.
   - Generates a tiny valid PNG buffer in memory and unique run paths.
   - Automatically provisions temporary `events` records via each owner's authenticated client and cleans up all uploaded objects with `storage.remove()` plus temporary events via standard permitted `DELETE` on `public.events`.
   - Verifies all 14 access/isolation scenarios plus live HTTP `GET` download of public assets.
2. **Read-Only SQL Catalog Check ([`supabase/tests/storage_policies.test.sql`](../supabase/tests/storage_policies.test.sql))**
   - Safe for copy-paste execution inside Supabase SQL Editor (zero `INSERT`, `UPDATE`, or `DELETE` statements).
   - Verifies bucket config (`public = true`, `5 MB` limit, allowed MIME types), RLS enabled on `storage.objects`, helper functions (`SECURITY DEFINER`, `search_path = ''`, role grants), and all four `niprix_media_owner_*` policies.

### Prerequisites: Create Two Test Organization Accounts

1. Create two separate test accounts in **Supabase Authentication** (via your Auth signup flow or **Authentication → Users → Add User** in the Supabase Dashboard) so the `auth.users` signup trigger creates two independent `organizations` rows:
   - Include `{"organization_name": "NIPRIX Storage Test Org A"}` in User A's user metadata (or let the trigger fallback apply).
   - Include `{"organization_name": "NIPRIX Storage Test Org B"}` in User B's user metadata.
2. Confirm both accounts are verified/confirmed and that their `organizations.status` is `'active'`.

### Local Environment Variables

Add the following variables to your gitignored `.env.local` file (never commit real passwords and never prefix test credentials with `NEXT_PUBLIC_`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key

NIPRIX_STORAGE_TEST_USER_A_EMAIL=storage-test-a@example.com
NIPRIX_STORAGE_TEST_USER_A_PASSWORD=your-test-password-a
NIPRIX_STORAGE_TEST_USER_B_EMAIL=storage-test-b@example.com
NIPRIX_STORAGE_TEST_USER_B_PASSWORD=your-test-password-b
```

Run the suite locally with:

```bash
npm run test:storage
```

---

## 8. Controlled Validation for `inactive` & `suspended` Organizations

Client roles (`authenticated`) intentionally receive column-level update grants only on `(organization_name, email, phone, description, logo_path)` — owners **cannot** alter `organizations.status` themselves.

To validate Storage blocking for non-active organizations in a controlled environment:

1. In a privileged **Supabase SQL Editor** session (never using client credentials), temporarily switch a dedicated test organization to `'inactive'` (and later `'suspended'`):
   ```sql
   UPDATE public.organizations
   SET status = 'inactive'
   WHERE id = '<test-org-a-uuid>';
   ```
2. Attempt `upload()`, `list()`, `move()`, and `remove()` via `@supabase/supabase-js` authenticated as that test account (or run `npm run test:storage` targeting that test organization) and confirm operations are blocked / listing returns zero objects because `app_private.current_organization_id()` returns `NULL`.
3. Immediately restore `'active'` status once verification completes:
   ```sql
   UPDATE public.organizations
   SET status = 'active'
   WHERE id = '<test-org-a-uuid>';
   ```

---

## 9. Private Participant Document Uploads Bucket (`niprix-participant-uploads`)

Defined by [`supabase/migrations/20261211000800_bonus_media_templates_uploads.sql`](../supabase/migrations/20261211000800_bonus_media_templates_uploads.sql).

### Bucket Configuration (Manual Creation Required Alongside `000800`)

| Setting | Value | Notes |
|---|---|---|
| **Bucket ID** | `niprix-participant-uploads` | Create manually in Supabase Storage |
| **Public** | `false` | **Strictly private** — no public URL CDN downloads |
| **Maximum File Size** | `5 MB` (`5242880` bytes) | Enforced by bucket config + client/server validation |
| **Allowed MIME Types** | `application/pdf`, `image/jpeg`, `image/png`, `image/webp` | Documents, IDs, resumes, or attendee images |

### Canonical Private Object Path

```text
organizations/{organization_id}/events/{event_id}/registrations/{upload_uuid}/{sanitized_filename}
```

### RLS & Upload-Slot Enforcement Summary

- **Rate-Limited Single-Use Slot Minting (`reserveParticipantUploadSlotAction` -> `public.reserve_participant_upload_slot`)**: Before uploading to `niprix-participant-uploads`, the registration form reserves a server-generated `upload_uuid` tied to the requester's trusted SHA-256 header fingerprint (max `10` uploads per `15` minutes per visitor per event, max `250` per `1` hour per event, `15`-minute upload window TTL).
- `niprix_participant_uploads_visitor_insert` (`INSERT` for `anon`, `authenticated`): Permitted strictly when `app_private.can_visitor_upload_registration_file(name)` confirms valid path length (`<= 500`) & filename (`^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$`), `CASE WHEN`-guarded UUID segments, an unexpired unconsumed upload slot with zero existing objects in that folder (`1` slot = `1` file), `events.status = 'published'`, `events.moderation_status = 'approved'` (once `000900` is applied), `events.registration_open = true`, `organizations.status = 'active'`, active registration window, and an active registration form with at least one enabled `'file'` field.
- **Registration Submission Integrity (`submit_public_registration`)**: Confirms the referenced file actually exists inside `storage.objects` (`niprix-participant-uploads`) with matching authoritative size & MIME type, rejects cross-registration file reuse (enforced via `registration_answers_unique_file_path_idx`), and marks the reserved upload slot consumed (`attempt_count = 2`).
- `niprix_participant_uploads_owner_select` (`SELECT` for `authenticated`): Active organization owners can read and generate short-lived signed URLs (`createSignedUrl(..., 60)`) strictly inside their own organization and owned event folders (`app_private.is_owned_participant_upload_path(name)`).
- **Zero Public Listing / Overwrites / Deletions**: Anonymous visitors cannot list, download, update, or delete any object in `niprix-participant-uploads`.
