# NIPRIX Event Management

**NIPRIX Event Management** is a full-stack Event Management & Registration SaaS platform built with Next.js 16.5.1 (App Router), React 19, TypeScript (strict mode), Tailwind CSS v4, Supabase PostgreSQL / Auth / RLS / Storage, Resend, GSAP, Framer Motion, and Lenis.

Organizers register organizations, build custom no-code event landing pages, design dynamic multi-type registration forms, configure free ticket tiers and capacities, publish readable public event URLs, issue verifiable QR confirmation passes, and inspect/export attendee rosters safely from an isolated multi-tenant dashboard.

---

## 1. Technology Stack & Architectural Choices

| Layer | Choice | Rationale |
| --- | --- | --- |
| **Framework & Routing** | **Next.js 16.5.1 App Router + React 19** | Co-locates Server Components, Server Actions, Route Handlers, `<Suspense>`, and `connection()` SSR auth guards while keeping public `/event/[slug]` routes fast and SEO-ready. |
| **Language** | **TypeScript (strict)** | `strict`, `noUncheckedIndexedAccess`, and `noImplicitOverride` enforce end-to-end schema alignment across forms, queries, and CSV serialization. |
| **Database, Auth & Storage** | **Supabase PostgreSQL + Auth + RLS + Storage** | Normalized relational integrity (`ON DELETE RESTRICT` + composite foreign keys), row-level multi-tenant isolation enforced inside Postgres rather than only UI checks, transactional `FOR UPDATE` seat locks, and organization-scoped media buckets. |
| **Validation** | **Zod v4 + React Hook Form + PL/pgSQL RPC** | Shared TypeScript schemas run on client + server, mirrored by database constraints and `submit_public_registration` PL/pgSQL validation. |
| **Email Delivery** | **Resend (`resend`)** | Server-side confirmation email dispatch after atomic registration commit with outbox status tracking in `registration_email_deliveries`. |
| **QR Tickets & Styling** | **Tailwind CSS v4 + `qrcode` + Lucide + Motion/GSAP** | Crisp editorial Midnight Navy & Warm Ivory UI system (`Instrument Serif`, `Manrope`, `DM Sans`) and standards-compliant QR verification passes. |

---

## 2. Core & Bonus Features Completed

### Completed Core Modules
1. **Organization Registration, Authentication & Profile Settings (`/signup`, `/login`, `/onboarding/complete`, `/auth/callback`, `/dashboard/settings`)**
   - Organization signup (name, email, phone, description, password) with Supabase Auth PKCE email verification callback and mandatory organization logo upload (`niprix-event-media`).
   - Server-enforced status guards (`active` allowed; `inactive`/`suspended` blocked) and editable Settings screen for updating organization profile details and replacing the organization logo under column-level `GRANT UPDATE` and Storage RLS.
2. **Organization Dashboard Overview (`/dashboard`)**
   - Live PostgreSQL metrics (Total Events, Active Events, Total Non-Cancelled Registrations, Upcoming Events), Next Event Spotlight, Upcoming/Past Event cards, Status Breakdown, Recent Registrations, and a 14-day live Registration Velocity bar chart.
3. **Event Creation & Lifecycle Management (`/dashboard/events`, `/dashboard/events/new`, `/dashboard/events/[eventId]/edit`)**
   - Server-paginated (`25`/page) searchable directory with status/timeframe filters, online/offline venue support, timezone-aware dates, banner/logo uploads, draft-only deletion guarded against registration history, and non-destructive cancellation.
4. **No-Code Landing Page Builder (`/dashboard/events/[eventId]/page-builder`)**
   - Supports all 7 sections (**About**, **Schedule**, **Speakers / Guests**, **Sponsors**, **Venue Details**, **FAQs**, **Contact Information**), add/remove/reorder (up/down), visibility toggles, hero heading/description/highlights, custom color palettes & typography presets, image uploads, live desktop/mobile preview, and reload persistence.
5. **Dynamic Registration Form Builder (`/dashboard/events/[eventId]/form-builder`)**
   - Supports all 9 required field types (`short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`), preset templates, custom options, required/enabled toggles, `minLength`/`maxLength`/`min`/`max` validation rules, reordering, and live preview.
6. **Ticket Categories & Capacity Management (`/dashboard/events/[eventId]/tickets`)**
   - Free ticket tiers with quantities bounded by `events.max_capacity`, category/event registration windows, floor checks protecting existing registrations, and real-time seat calculations (`status <> 'cancelled'`).
7. **Publishing & Public Event Pages (`/dashboard/events/[eventId]/publish`, `/event/[slug]`)**
   - Server-evaluated readiness checklist, globally unique normalized URL slugs, publish/unpublish/registration-open controls, SEO metadata, and sessionless public rendering without login.
8. **Atomic Participant Registration & Confirmation (`/event/[slug]`, `/event/[slug]/confirmation/[confirmationToken]`)**
   - Idempotent atomic Postgres reservation (`events` then `ticket_categories` `FOR UPDATE`), unique `NIPRIX-YYYY-XXXXXXXX` code, 64-hex CSPRNG confirmation token, zero-PII confirmation page, Resend email outbox tracking, honeypot + SHA-256 rate limiting.
9. **Event & Participant Management Dashboard (`/dashboard/participants`, `/dashboard/events/[eventId]/participants`)**
   - Org-wide and per-event analytics, ticket-wise breakdown, search (`name`, `email`, `phone`, `registration_code`), combined Event/Ticket/Status/Date/Sort filters, pagination (`25`/page), `ParticipantDetailDialog` with archived answer snapshots (`registration_field_id IS NULL`), quick lifecycle controls, and formula-safe UTF-8 CSV export (`/api/dashboard/participants/export`, `5,000`-row cap).

### Bonus Features Implemented vs Intentionally Skipped
- **Implemented Bonus Items:**
  - **Downloadable QR Confirmation Ticket (`ConfirmationPassCard.tsx`, `src/lib/registration/qr.ts`):** Generates a scannable QR code on the confirmation pass encoding the confirmation verification URL and downloads a printable branded PNG ticket.
  - **Live Registration Velocity Chart (`RegistrationTrendCard.tsx`, `src/lib/dashboard/trends.ts`):** 14-day daily PostgreSQL registration trend chart on the organizer overview dashboard.
  - **Field Validation Rules (`minLength`, `maxLength`, `min`, `max`):** Supported across the Form Builder, Server Actions, and Postgres RPC (`20261211000700`).
  - **Automated Verification Suites (`scripts/test-*.mjs`):** 8 dedicated test scripts covering builders, capacity, publishing, registration validation, CSV export/participants, Storage RLS, and concurrency.
- **Intentionally Skipped Optional Bonus Items:**
  - **Platform Admin Panel:** Deferred to preserve strict single-organization tenant isolation and avoid premature global admin privilege surfaces.
  - **Anonymous Custom Registration File Uploads:** Deferred to keep unauthenticated public submissions free of binary Storage abuse/malware risk.
  - **Multiple Landing Page Templates / Drag-and-Drop Reordering:** Deferred in favor of deep stabilization of the `"niprix-modern"` template and reliable accessible up/down section controls; Part 2.1 major UI redesign was also explicitly deferred by the project owner.

---

## 3. Database Architecture & Migration Order

Full ER diagram, constraints, indexes, and security policies are documented in:
- [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [`docs/DATABASE_SECURITY.md`](./docs/DATABASE_SECURITY.md)
- [`docs/STORAGE_SETUP.md`](./docs/STORAGE_SETUP.md)

### Canonical Migration Sequence (`supabase/migrations/`)

1. `20261209000100_create_core_schema.sql` — 9 core tables (`organizations`, `events`, `event_pages`, `event_sections`, `registration_forms`, `registration_fields`, `ticket_categories`, `registrations`, `registration_answers`), composite FKs, constraints, indexes.
2. `20261210000200_enable_rls_and_auth_trigger.sql` — `app_private` security helpers, RLS policies, least-privilege grants, `auth.users` signup trigger.
3. `20261210000300_storage_policies.sql` — Organization/event-scoped Storage policies for `niprix-event-media`.
4. `20261210000400_restore_private_registration_grants.sql` — Restores `SELECT`-only `authenticated` access and zero `anon` privileges on `registrations` and `registration_answers`.
5. `20261210000500_public_event_availability_rpc.sql` — Adds `public.get_public_event_ticket_summary(target_slug)`.
6. `20261210000600_atomic_registration_and_confirmation.sql` — Adds `registration_email_deliveries`, `registration_rate_limits`, `submit_public_registration`, `get_public_registration_confirmation`, and `record_registration_email_delivery`.
7. `20261211000700_harden_registration_rpc_validation.sql` — Mirrors email, phone, number bounds, date calendar validity, and text length bounds inside `public.submit_public_registration`.

> **Supabase SQL Editor Note:** Apply any unapplied migrations in exact filename order (`000500` -> `000600` -> `000700`). Keep `registration_email_deliveries` (`SELECT`-only for `authenticated`) and `registration_rate_limits` (zero client grants) locked down if Data API table exposure is enabled.

---

## 4. Storage, Auth & Resend Setup

1. **Storage Bucket (`niprix-event-media`):**
   - Public read bucket (`public = true`), **5 MB** file limit, allowed MIME types: `image/jpeg`, `image/png`, `image/webp`.
   - Enforced upload prefixes: `organizations/{organization_id}/branding/{file}` and `organizations/{organization_id}/events/{event_id}/{file}`.
2. **Supabase Auth Redirects:**
   - Under **Authentication -> URL Configuration**, set **Site URL** to your origin (`http://localhost:3000` locally or your Vercel URL in production) and add `/auth/callback` (e.g. `https://your-app.vercel.app/auth/callback`) to **Redirect URLs**.
3. **Resend Email Delivery:**
   - Create a Resend API key and verify a sender domain in Resend.
   - Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` in `.env.local` (never prefix with `NEXT_PUBLIC_`).

---

## 5. Environment Variables

Copy `.env.example` to `.env.local` (already gitignored via `.gitignore`):

```bash
cp .env.example .env.local
```

Required variables (see [`.env.example`](./.env.example)):

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable/anon key (never `service_role`) |
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical origin (`http://localhost:3000` or `https://your-app.vercel.app`) for confirmation links and metadata |
| `RESEND_API_KEY` | Server-only | Resend API key for confirmation emails |
| `RESEND_FROM_EMAIL` | Server-only | Verified sender address (`NIPRIX Events <events@domain.com>`) |
| `NIPRIX_STORAGE_TEST_USER_A_EMAIL` / `_PASSWORD` | Local Test Only | Optional Owner A account for `test:storage` and `test:registration-concurrency` |
| `NIPRIX_STORAGE_TEST_USER_B_EMAIL` / `_PASSWORD` | Local Test Only | Optional Owner B account for cross-tenant `test:storage` tests |

Never store secrets or `SUPABASE_SERVICE_ROLE_KEY` in client code or Git.

---

## 6. Local Installation, Commands & Tests

```bash
# Install dependencies
npm install

# Run local development server
npm run dev -- --port 3000

# Build and run production server locally
npm run build
npm run start

# Type-checking & linting
npx tsc --noEmit
npm run lint

# Automated unit & integration test suites
npm run test:page-builder
npm run test:registration-form
npm run test:tickets
npm run test:publishing
npm run test:registration
npm run test:participants
npm run test:e2e-security               # Offline security scans + live two-org DB isolation E2E
npm run test:storage                    # Requires test user credentials & live Storage bucket
npm run test:registration-concurrency   # Requires migrations 000500–000700 applied remotely
```

---

## 7. Walkthrough & Evaluator Access

### End-to-End Test Workflow
1. **Organization Sign-Up & Onboarding:** Visit `/signup`, fill organization profile + mandatory logo, confirm email via `/auth/callback`, and land on `/dashboard`.
2. **Create Event & Builders:** Create an event via `/dashboard/events/new`, upload banner/logo, customize landing page sections and colors/fonts (`/page-builder`), configure registration fields (`/form-builder`), and set free ticket tiers bounded by `max_capacity` (`/tickets`).
3. **Publish & Public Registration:** Review readiness checks on `/publish`, customize slug, publish + open registrations, open `/event/[slug]` in an incognito window, pick a pass, submit dynamic answers, inspect the QR confirmation page (`/event/[slug]/confirmation/[token]`), download the QR pass PNG, and confirm email receipt (when Resend is configured).
4. **Organizer Management:** Review updated `/dashboard` counts & 14-day chart, open `/dashboard/events/[eventId]/participants`, inspect participant modal (email status + historical answers), test search/filters/pagination, and download sanitized CSV via `/api/dashboard/participants/export`.

### Evaluator Account Guidance
Do **not** commit evaluator credentials to a public GitHub repository. Provide dedicated demo organizer credentials privately through the evaluation submission form, or let reviewers create an isolated organization via `/signup` + `/login`.

---

## 8. Assumptions & Known Limitations

- **Free Registrations Only:** All ticket categories are free; no payment gateway or pricing schema is included.
- **Draft-Only Hard Deletion:** Events or ticket categories with existing registration history (`registrations` rows including `cancelled`) cannot be permanently deleted (`ON DELETE RESTRICT` + app guards); organizers cancel events or deactivate categories to preserve attendee records.
- **CSV Export Limit:** Filtered CSV exports cap cleanly at `5,000` rows per file (`HTTP 422`) rather than silently truncating large datasets.
- **External Provider Dependencies:** Live registration submission and confirmation lookup require migrations `000500`–`000700` to be applied in Supabase; live email delivery requires valid `RESEND_API_KEY` + verified `RESEND_FROM_EMAIL`.

---

## 9. Deployment (Vercel)

1. Push the repository cleanly to GitHub (verifying `.env.local` is excluded by `git status`).
2. Import the repository into Vercel and configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`, and `RESEND_FROM_EMAIL`.
3. Add `https://<your-vercel-domain>/auth/callback` in Supabase **Authentication -> Redirect URLs** and set Supabase **Site URL** to `https://<your-vercel-domain>`.
4. After deployment, run a full smoke test covering signup/login, publishing, visitor registration, QR ticket download, email receipt, and CSV export on the live URL.

For full visual, typographic, color, and motion specifications, see [DESIGN.md](./DESIGN.md).
