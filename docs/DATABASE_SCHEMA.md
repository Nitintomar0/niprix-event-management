# NIPRIX Event Management — Core PostgreSQL Database Schema

Reference specifications for the core relational database schema and security layer:
- Core schema: [`supabase/migrations/20261209000100_create_core_schema.sql`](../supabase/migrations/20261209000100_create_core_schema.sql)
- RLS, grants & auth trigger: [`supabase/migrations/20261210000200_enable_rls_and_auth_trigger.sql`](../supabase/migrations/20261210000200_enable_rls_and_auth_trigger.sql)
- Storage policies: [`supabase/migrations/20261210000300_storage_policies.sql`](../supabase/migrations/20261210000300_storage_policies.sql)
- Private registration grants restore: [`supabase/migrations/20261210000400_restore_private_registration_grants.sql`](../supabase/migrations/20261210000400_restore_private_registration_grants.sql)
- Public ticket availability RPC: [`supabase/migrations/20261210000500_public_event_availability_rpc.sql`](../supabase/migrations/20261210000500_public_event_availability_rpc.sql)
- Atomic registration & confirmation: [`supabase/migrations/20261210000600_atomic_registration_and_confirmation.sql`](../supabase/migrations/20261210000600_atomic_registration_and_confirmation.sql)
- RPC field validation hardening: [`supabase/migrations/20261211000700_harden_registration_rpc_validation.sql`](../supabase/migrations/20261211000700_harden_registration_rpc_validation.sql)
- Security & policy reference: [`docs/DATABASE_SECURITY.md`](./DATABASE_SECURITY.md)

> **Migration Application Sequence**: Migrations `000100`–`000400` establish the nine core tables, RLS policies, Storage bucket policies, and least-privilege table grants. Apply `000500` -> `000600` -> `000700` in exact order in the Supabase SQL Editor before enabling live public registrations and confirmation lookups.

---

## Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| ORGANIZATIONS : "owns"
    ORGANIZATIONS ||--o{ EVENTS : "hosts"
    EVENTS ||--|| EVENT_PAGES : "has one"
    EVENT_PAGES ||--o{ EVENT_SECTIONS : "contains"
    EVENTS ||--|| REGISTRATION_FORMS : "has one"
    REGISTRATION_FORMS ||--o{ REGISTRATION_FIELDS : "defines"
    EVENTS ||--o{ TICKET_CATEGORIES : "offers"
    EVENTS ||--o{ REGISTRATIONS : "receives"
    TICKET_CATEGORIES ||--o{ REGISTRATIONS : "classifies"
    REGISTRATIONS ||--o{ REGISTRATION_ANSWERS : "records"
    REGISTRATIONS ||--|| REGISTRATION_EMAIL_DELIVERIES : "tracks"
    EVENTS ||--o{ REGISTRATION_EMAIL_DELIVERIES : "groups"
    REGISTRATION_FIELDS ||--o{ REGISTRATION_ANSWERS : "referenced by (nullable)"

    ORGANIZATIONS {
        uuid id PK
        uuid owner_user_id UK
        text organization_name
        text email
        text phone
        text description
        text logo_path
        text status
        timestamptz created_at
        timestamptz updated_at
    }

    EVENTS {
        uuid id PK
        uuid organization_id FK
        text name
        text slug UK
        text description
        text category
        timestamptz start_at
        timestamptz end_at
        text timezone
        text event_mode
        text venue_name
        text venue_address
        text organizer_name
        text organizer_email
        text organizer_phone
        text banner_path
        text logo_path
        integer max_capacity
        timestamptz registration_start_at
        timestamptz registration_end_at
        text status
        boolean registration_open
        timestamptz created_at
        timestamptz updated_at
    }

    EVENT_PAGES {
        uuid id PK
        uuid event_id UK
        text template_key
        text heading
        text description
        jsonb highlights
        jsonb theme
        timestamptz created_at
        timestamptz updated_at
    }

    EVENT_SECTIONS {
        uuid id PK
        uuid event_page_id FK
        text section_type
        text title
        jsonb content
        integer sort_order
        boolean is_visible
        timestamptz created_at
        timestamptz updated_at
    }

    REGISTRATION_FORMS {
        uuid id PK
        uuid event_id UK
        text title
        text description
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    REGISTRATION_FIELDS {
        uuid id PK
        uuid registration_form_id FK
        text field_key
        text label
        text field_type
        boolean is_required
        jsonb options
        jsonb validation_rules
        integer sort_order
        boolean is_enabled
        timestamptz created_at
        timestamptz updated_at
    }

    TICKET_CATEGORIES {
        uuid id PK
        uuid event_id FK
        text name
        text description
        integer quantity
        integer sort_order
        boolean is_active
        timestamptz registration_start_at
        timestamptz registration_end_at
        timestamptz created_at
        timestamptz updated_at
    }

    REGISTRATIONS {
        uuid id PK
        uuid event_id FK
        uuid ticket_category_id FK
        text registration_code UK
        text participant_name
        text email
        text phone
        text status
        text idempotency_key
        text confirmation_token UK
        timestamptz created_at
        timestamptz updated_at
    }

    REGISTRATION_EMAIL_DELIVERIES {
        uuid id PK
        uuid registration_id UK
        uuid event_id FK
        text status
        text provider
        text provider_message_id
        text error_message
        integer attempts
        timestamptz last_attempt_at
        timestamptz sent_at
        timestamptz created_at
        timestamptz updated_at
    }

    REGISTRATION_RATE_LIMITS {
        text scope_key PK
        timestamptz window_started_at
        integer attempt_count
    }

    REGISTRATION_ANSWERS {
        uuid id PK
        uuid registration_id FK
        uuid registration_field_id FK
        text field_key
        text field_label
        text field_type
        jsonb answer
        timestamptz created_at
    }
```

---

## Shared Infrastructure

- **Primary Keys**: Every table uses `uuid PRIMARY KEY DEFAULT gen_random_uuid()`.
- **Timestamps**: All tables store timezone-aware `timestamptz` columns (`DEFAULT now()`).
- **Automatic `updated_at` Maintenance**: `public.set_updated_at()` is invoked via `BEFORE UPDATE` triggers on all mutable tables (`organizations`, `events`, `event_pages`, `event_sections`, `registration_forms`, `registration_fields`, `ticket_categories`, `registrations`). `registration_answers` is append-only (`created_at` only) to preserve historical submission snapshots.
- **No Payment Tables**: Ticket tiers track capacity and registration windows only; no payment, invoice, or card tables are included.

---

## Table Specifications

### 1. `public.organizations`

Stores organizer workspace profiles. Each authenticated organizer owns a single organization record.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Organization identifier |
| `owner_user_id` | `uuid` | `NOT NULL`, `UNIQUE`, `REFERENCES auth.users(id) ON DELETE RESTRICT` | One organization per owner user |
| `organization_name` | `text` | `NOT NULL`, non-blank `CHECK` | Display name |
| `email` | `text` | `NOT NULL`, non-blank `CHECK` | Primary contact email |
| `phone` | `text` | Nullable | Optional contact phone |
| `description` | `text` | Nullable | Organization bio |
| `logo_path` | `text` | Nullable | Storage object path (added in Storage phase) |
| `status` | `text` | `NOT NULL`, `DEFAULT 'active'`, `CHECK` | `'active' \| 'inactive' \| 'suspended'` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Maintained via `set_updated_at()` |

---

### 2. `public.events`

Stores event schedules, venue/mode configuration, organizer contact overrides, capacity, and publication state.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Event identifier |
| `organization_id` | `uuid` | `NOT NULL`, `REFERENCES public.organizations(id) ON DELETE RESTRICT` | Owning organization |
| `name` | `text` | `NOT NULL`, non-blank `CHECK` | Event title |
| `slug` | `text` | `NOT NULL`, `UNIQUE`, lowercase slug regex `CHECK` | Readable URL slug (`a-z0-9-`) |
| `description` | `text` | Nullable | Event summary |
| `category` | `text` | `NOT NULL`, non-blank `CHECK` | Event category |
| `start_at` | `timestamptz` | `NOT NULL` | Event start timestamp |
| `end_at` | `timestamptz` | `NOT NULL`, `CHECK (end_at > start_at)` | Event end timestamp (must be strictly after `start_at`) |
| `timezone` | `text` | `NOT NULL`, `DEFAULT 'UTC'`, non-blank `CHECK` | IANA timezone name |
| `event_mode` | `text` | `NOT NULL`, `CHECK (event_mode IN ('online', 'offline'))` | Delivery mode |
| `venue_name` | `text` | Nullable | Venue name (optional for online/drafts) |
| `venue_address` | `text` | Nullable | Venue street/city address |
| `organizer_name` | `text` | `NOT NULL`, non-blank `CHECK` | Event contact name |
| `organizer_email` | `text` | `NOT NULL`, non-blank `CHECK` | Event contact email |
| `organizer_phone` | `text` | Nullable | Optional contact phone |
| `banner_path` | `text` | Nullable | Storage path for hero banner |
| `logo_path` | `text` | Nullable | Storage path for event badge/logo |
| `max_capacity` | `integer` | `NOT NULL`, `CHECK (max_capacity > 0)` | Maximum attendee capacity |
| `registration_start_at` | `timestamptz` | Nullable | Optional global window start |
| `registration_end_at` | `timestamptz` | Nullable, window `CHECK` | Must be `>= registration_start_at` |
| `status` | `text` | `NOT NULL`, `DEFAULT 'draft'`, `CHECK` | `'draft' \| 'published' \| 'cancelled'` |
| `registration_open` | `boolean` | `NOT NULL`, `DEFAULT false` | Explicit toggle for registration acceptance |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Maintained via `set_updated_at()` |

**Indexes**: `idx_events_org_status (organization_id, status)`, `idx_events_org_start_at (organization_id, start_at DESC)`, `idx_events_status_start_at (status, start_at)`, plus unique index on `slug`.

---

### 3. `public.event_pages`

One-to-one public landing page configuration per event.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Page identifier |
| `event_id` | `uuid` | `NOT NULL`, `UNIQUE`, `REFERENCES public.events(id) ON DELETE CASCADE` | Strictly 1 page per event |
| `template_key` | `text` | `NOT NULL`, `DEFAULT 'editorial'`, non-blank `CHECK` | Template identifier |
| `heading` | `text` | `NOT NULL`, non-blank `CHECK` | Public hero headline |
| `description` | `text` | Nullable | Public hero intro copy |
| `highlights` | `jsonb` | `NOT NULL`, `DEFAULT '[]'`, array `CHECK` | Structured highlight items |
| `theme` | `jsonb` | `NOT NULL`, `DEFAULT '{}'`, object `CHECK` | Theme/accent overrides |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Maintained via `set_updated_at()` |

---

### 4. `public.event_sections`

Ordered content blocks rendered on an `event_pages` record.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Section identifier |
| `event_page_id` | `uuid` | `NOT NULL`, `REFERENCES public.event_pages(id) ON DELETE CASCADE` | Parent page |
| `section_type` | `text` | `NOT NULL`, enum `CHECK` | Allowed: `about`, `schedule`, `speakers`, `sponsors`, `venue`, `faqs`, `contact`, `highlights`, `custom` |
| `title` | `text` | `NOT NULL`, non-blank `CHECK` | Section heading |
| `content` | `jsonb` | `NOT NULL`, `DEFAULT '{}'`, object `CHECK` | Flexible section payload |
| `sort_order` | `integer` | `NOT NULL`, `DEFAULT 0`, `CHECK (sort_order >= 0)` | Display sequence |
| `is_visible` | `boolean` | `NOT NULL`, `DEFAULT true` | Visibility toggle |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Maintained via `set_updated_at()` |

**Index**: `idx_event_sections_page_order (event_page_id, sort_order)`.

---

### 5. `public.registration_forms`

One-to-one custom registration form configuration per event.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Form identifier |
| `event_id` | `uuid` | `NOT NULL`, `UNIQUE`, `REFERENCES public.events(id) ON DELETE CASCADE` | Strictly 1 form per event |
| `title` | `text` | `NOT NULL`, non-blank `CHECK` | Form heading |
| `description` | `text` | Nullable | Instructions for registrants |
| `is_active` | `boolean` | `NOT NULL`, `DEFAULT true` | Active status |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Maintained via `set_updated_at()` |

---

### 6. `public.registration_fields`

Ordered custom questions attached to a `registration_forms` record.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Field identifier |
| `registration_form_id` | `uuid` | `NOT NULL`, `REFERENCES public.registration_forms(id) ON DELETE CASCADE` | Parent form |
| `field_key` | `text` | `NOT NULL`, snake_case regex `CHECK`, `UNIQUE (registration_form_id, field_key)` | Stable key per form |
| `label` | `text` | `NOT NULL`, non-blank `CHECK` | Question label |
| `field_type` | `text` | `NOT NULL`, enum `CHECK` | Allowed: `short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date` |
| `is_required` | `boolean` | `NOT NULL`, `DEFAULT false` | Required indicator |
| `options` | `jsonb` | `NOT NULL`, `DEFAULT '[]'`, array `CHECK` | Options for choice fields |
| `validation_rules` | `jsonb` | `NOT NULL`, `DEFAULT '{}'`, object `CHECK` | Min/max/pattern metadata |
| `sort_order` | `integer` | `NOT NULL`, `DEFAULT 0`, `CHECK (sort_order >= 0)` | Display sequence |
| `is_enabled` | `boolean` | `NOT NULL`, `DEFAULT true` | Active toggle |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Maintained via `set_updated_at()` |

**Index**: `idx_registration_fields_form_order (registration_form_id, sort_order)`.

---

### 7. `public.ticket_categories`

Capacity tiers offered for an event (no payment fields).

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()`, `UNIQUE (event_id, id)` | Ticket tier identifier; composite unique key enables cross-event integrity |
| `event_id` | `uuid` | `NOT NULL`, `REFERENCES public.events(id) ON DELETE CASCADE`, `UNIQUE (event_id, id)` | Parent event |
| `name` | `text` | `NOT NULL`, non-blank `CHECK`, `UNIQUE (event_id, name)` | Tier name (unique per event) |
| `description` | `text` | Nullable | Tier benefits/notes |
| `quantity` | `integer` | `NOT NULL`, `CHECK (quantity > 0)` | Seat allocation for this tier |
| `sort_order` | `integer` | `NOT NULL`, `DEFAULT 0`, `CHECK (sort_order >= 0)` | Display order |
| `is_active` | `boolean` | `NOT NULL`, `DEFAULT true` | Tier availability flag |
| `registration_start_at` | `timestamptz` | Nullable | Optional tier-level window start |
| `registration_end_at` | `timestamptz` | Nullable, window `CHECK` | Must be `>= registration_start_at` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Maintained via `set_updated_at()` |

**Index**: `idx_ticket_categories_event_order (event_id, sort_order)`.

---

### 8. `public.registrations`

Attendee registration records linked to an event and a ticket category.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Registration identifier |
| `event_id` | `uuid` | `NOT NULL`, `REFERENCES public.events(id) ON DELETE RESTRICT` | Protects historical registrations; also part of composite ticket FK |
| `ticket_category_id` | `uuid` | `NOT NULL`, composite FK `(event_id, ticket_category_id) REFERENCES public.ticket_categories(event_id, id) ON DELETE RESTRICT` | Ensures ticket belongs to the same event and preserves history |
| `registration_code` | `text` | `NOT NULL`, `UNIQUE`, non-blank `CHECK` | Unique attendee pass code |
| `participant_name` | `text` | `NOT NULL`, non-blank `CHECK` | Attendee full name |
| `email` | `text` | `NOT NULL`, non-blank `CHECK` | Attendee email |
| `phone` | `text` | Nullable | Optional phone |
| `status` | `text` | `NOT NULL`, `DEFAULT 'confirmed'`, `CHECK` | `'pending' \| 'confirmed' \| 'checked_in' \| 'waitlisted' \| 'cancelled'` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Submission timestamp |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Maintained via `set_updated_at()` |

**Indexes**:
- `idx_registrations_event_created (event_id, created_at DESC)`
- `idx_registrations_event_status (event_id, status)`
- `idx_registrations_ticket_status (ticket_category_id, status)`
- `idx_registrations_email_lower (lower(email))`
- `idx_registrations_event_participant_lower (event_id, lower(participant_name))`
- Unique index on `registration_code`

---

### 9. `public.registration_answers`

Immutable answer snapshots captured at registration submission time.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `DEFAULT gen_random_uuid()` | Answer identifier |
| `registration_id` | `uuid` | `NOT NULL`, `REFERENCES public.registrations(id) ON DELETE CASCADE` | Parent registration |
| `registration_field_id` | `uuid` | Nullable, `REFERENCES public.registration_fields(id) ON DELETE SET NULL` | Preserves answer even if field is deleted |
| `field_key` | `text` | `NOT NULL`, non-blank `CHECK`, `UNIQUE (registration_id, field_key)` | Snapshot of field key |
| `field_label` | `text` | `NOT NULL`, non-blank `CHECK` | Snapshot of field label |
| `field_type` | `text` | `NOT NULL`, enum `CHECK` | Snapshot of field type (`short_text` .. `date`) |
| `answer` | `jsonb` | `NOT NULL` | JSONB-encoded answer value |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Submission timestamp |

**Security & Integrity Requirement**: Future server-side registration handlers (Route Handlers, Server Actions, or RPCs) **must verify** that every submitted `registration_field_id` belongs to the registration's own event form (`registration_forms.event_id = registrations.event_id`) and validate/derive snapshot metadata on the server. Never trust a client-supplied `registration_field_id` without verification.

**Indexes**: `idx_registration_answers_registration_id (registration_id)` and partial index `idx_registration_answers_field_id (registration_field_id) WHERE registration_field_id IS NOT NULL`.

---

## Key Architectural & Data-Preservation Decisions

1. **Cross-Event Ticket Integrity (`UNIQUE (event_id, id)` + Composite FK)**: `ticket_categories` defines `UNIQUE (event_id, id)` and `registrations` references it via the composite foreign key `(event_id, ticket_category_id) REFERENCES public.ticket_categories(event_id, id) ON DELETE RESTRICT`, preventing a registration from ever referencing a ticket tier from a different event at the database layer.
2. **Historical Protection (`ON DELETE RESTRICT`)**: `organizations.owner_user_id`, `events.organization_id`, `registrations.event_id`, and the composite `registrations` → `ticket_categories` foreign key use `ON DELETE RESTRICT` so historical events and attendee registrations cannot be accidentally wiped out by parent deletion. Organizers cancel events or deactivate ticket tiers rather than hard-deleting active records.
3. **Answer Snapshots & Server-Side Field Verification (`ON DELETE SET NULL`)**: `registration_answers` stores `field_key`, `field_label`, and `field_type` snapshots alongside a nullable `registration_field_id` (`ON DELETE SET NULL`), keeping historical responses intact even if form questions are edited or removed later. Server-side registration handlers must always verify that each submitted `registration_field_id` belongs to the registration's event form before inserting answers.
4. **Strict 1:1 Sub-Resources**: `event_pages.event_id` and `registration_forms.event_id` both carry `UNIQUE` constraints to enforce one landing page and one registration form per event.
5. **Valid Event Time Ranges (`end_at > start_at`)**: `events_date_range_check` requires event end timestamps to be strictly after start timestamps, preventing zero-duration or inverted events.
6. **Public Aggregate Ticket Summary RPC (`20261210000500`)**: `public.get_public_event_ticket_summary(target_slug text)` computes non-PII aggregate occupied seat counts (`status <> 'cancelled'`) for published events owned by active organizations so public pages never query `public.registrations` directly.
7. **Atomic Public Registration & Confirmation (`20261210000600`, depends on `20261210000500`)**:
   - Adds `idempotency_key` (with partial unique index `(event_id, idempotency_key)`) and CSPRNG `confirmation_token` (`UNIQUE`) to `public.registrations`.
   - Adds `public.registration_email_deliveries` (`pending | sent | failed | not_configured`, RLS owner-SELECT only) for Resend email tracking without rolling back committed seat reservations.
   - Adds `public.registration_rate_limits` storing SHA-256 hashed fingerprints only (zero raw IPs, zero public grants).
   - Provides `submit_public_registration`, `get_public_registration_confirmation`, and `record_registration_email_delivery` (`SECURITY DEFINER`, fixed `search_path = ''`, ordered `FOR UPDATE` locking on `events` then `ticket_categories`).

---

## Forward Bonus & Governance Extensions (`20261211000800` & `20261211000900`)

### 10. Event Media Links, Gallery & Private Form Uploads (`20261211000800_bonus_media_templates_uploads.sql`)

> **Execution Order & Transaction Safety**: All five pending migrations (`20261210000500` → `20261210000600` → `20261211000700` → `20261211000800` → `20261211000900`) are wrapped in outer `BEGIN; ... COMMIT;` transactions with `DO $$` prerequisite and downgrade-prevention checks enforcing strict forward application.

- **`public.events` additive columns**:
  - `online_meeting_url` (`text`, nullable, `http(s)://` CHECK) — optional meeting/stream link for `online` events.
  - `promo_video_url` (`text`, nullable, `http(s)://` CHECK) — optional YouTube or Vimeo teaser URL rendered through safe allowlisted embed parsing.
  - `gallery_paths` (`jsonb`, `NOT NULL DEFAULT '[]'::jsonb`, array CHECK with max 8 items) — ordered event gallery image paths under `organizations/{org_id}/events/{event_id}/`.
- **Custom Form `'file'` Field Support & Single-Use Upload Verification**:
  - Extends `registration_fields.field_type` and `registration_answers.field_type` `CHECK` constraints to include `'file'` alongside `short_text .. date`.
  - Adds partial unique index `registration_answers_unique_file_path_idx` on `((answer ->> 'path')) WHERE field_type = 'file' AND jsonb_typeof(answer) = 'object' AND (answer ->> 'path') IS NOT NULL` to prevent file-path reuse across registrations.
  - Adds `public.reserve_participant_upload_slot(p_slug, p_event_id, p_requester_fingerprint)` (`SECURITY DEFINER`, `SET search_path = ''`) to mint short-lived, rate-limited single-use `upload_uuid` folders in `public.registration_rate_limits`.
  - Updates `submit_public_registration` so `'file'` answers safely validate whole integer `sizeBytes` and `maxFileSizeMb` (`1`–`5` MB), verify the object exists in `storage.objects` (`niprix-participant-uploads`) with matching authoritative size & MIME type, reject cross-registration reuse, consume the reserved upload slot (`attempt_count = 2`), and store validated JSONB metadata (`path`, `fileName`, `mimeType`, `sizeBytes`).

### 11. Platform Administration, Moderation, Safety Reports & Audit Logs (`20261211000900_platform_admin_moderation_audit.sql`)

| Table / Extension | Key Columns | Constraints & Purpose |
|---|---|---|
| `public.platform_admins` | `user_id` (PK -> `auth.users`), `email`, `role` (`admin \| super_admin`), `is_active`, `created_at` | Manually provisioned global operators (zero public signup). |
| `public.events` moderation columns | `moderation_status` (`approved \| taken_down`), `moderation_reason`, `moderated_at`, `moderated_by_user_id` | Protected by `BEFORE UPDATE` trigger `trg_events_protect_moderation_columns` requiring active `platform_admins` + `app.admin_rpc = 'true'` (or non-JWT direct SQL superuser), and blocking owners from re-opening `registration_open` while `taken_down`. |
| `public.organization_status_history` | `id`, `organization_id` (FK), `previous_status`, `new_status`, `reason`, `acted_by_user_id`, `created_at` | Immutable history of admin org activations/suspensions. |
| `public.event_moderation_logs` | `id`, `event_id` (FK), `action` (`take_down \| restore`), `reason`, `acted_by_user_id`, `created_at` | Immutable log of event takedowns and restorations. |
| `public.event_reports` | `id`, `event_id` (FK), `reason`, `description`, `requester_fingerprint`, `status` (`open \| reviewed \| resolved \| dismissed`), `moderation_notes`, `reviewed_by_user_id`, `reviewed_at`, `created_at` | Visitor-reported events queued for moderator review. |
| `public.admin_audit_logs` | `id`, `actor_user_id`, `actor_email`, `action`, `target_type`, `target_id`, `reason`, `metadata` (`jsonb`), `created_at` | Immutable audit ledger across all admin governance actions. |

- **Transactional Governance & Moderation-Aligned Public RPCs (`SECURITY DEFINER`, `SET search_path = ''`)**:
  - `public.submit_public_event_report(p_slug, p_reason, p_description, p_requester_fingerprint)`
  - `public.admin_set_organization_status(p_organization_id, p_new_status, p_reason)`
  - `public.admin_moderate_event(p_event_id, p_action, p_reason)` (resets `app.admin_rpc` immediately after updating `events`)
  - `public.admin_review_event_report(p_report_id, p_status, p_notes, p_take_down_event)` (enforces `<= 500`-char `p_notes`, requires `status = 'resolved'` for takedown, validates takedown reason `3..500` chars upfront, and rolls back report state atomically if `admin_moderate_event` fails)
  - Refreshes `get_public_event_ticket_summary`, `can_visitor_upload_registration_file`, `reserve_participant_upload_slot`, and `submit_public_registration` with `moderation_status = 'approved'` and explicit `REVOKE`/`GRANT` statements, while preserving zero-PII pass lookup via `get_public_registration_confirmation` for previously registered attendees.
