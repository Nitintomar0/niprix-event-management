<div align="center">

# NIPRIX Event Management

**Production-Grade Multi-Tenant Event Management, No-Code Landing Page Builder & Atomic Registration SaaS**

*Built for **Addon Shareware Private Limited** using Next.js 16.5.1 App Router, React 19, TypeScript, Tailwind CSS v4, Supabase PostgreSQL / Auth / RLS / Storage, `@dnd-kit`, `qrcode`, and Resend.*

[![Next.js](https://img.shields.io/badge/Next.js-16.5.1-10192A?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-465BC5?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-157F56?style=flat-square&logo=supabase)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)

**GitHub Repository:** [github.com/Nitintomar0/niprix-event-management](https://github.com/Nitintomar0/niprix-event-management)

</div>

---

## Table of Contents

1. [Executive Overview](#1-executive-overview)
2. [Problem Statement & Product Vision](#2-problem-statement--product-vision)
3. [Key Highlights](#3-key-highlights)
4. [Complete Core Feature Set](#4-complete-core-feature-set)
5. [Complete Bonus Feature Set](#5-complete-bonus-feature-set)
6. [Visual Identity & UI/UX System](#6-visual-identity--uiux-system)
7. [Technology Stack & Dependency Matrix](#7-technology-stack--dependency-matrix)
8. [High-Level Architecture](#8-high-level-architecture)
9. [Project Folder Structure](#9-project-folder-structure)
10. [Database Architecture & Schema Summary](#10-database-architecture--schema-summary)
11. [Migration Order & Remote Sync Matrix](#11-migration-order--remote-sync-matrix)
12. [Multi-Tenant Security, RLS & Least-Privilege Grants](#12-multi-tenant-security-rls--least-privilege-grants)
13. [Storage Buckets & Media Lifecycle](#13-storage-buckets--media-lifecycle)
14. [Organization Auth, Onboarding & Status Enforcement](#14-organization-auth-onboarding--status-enforcement)
15. [Event Creation, Media Gallery & Promo Video Pipeline](#15-event-creation-media-gallery--promo-video-pipeline)
16. [No-Code Landing Page Builder & Templates](#16-no-code-landing-page-builder--templates)
17. [Dynamic Registration Form Builder & Private File Uploads](#17-dynamic-registration-form-builder--private-file-uploads)
18. [Ticket Categories, Windows & Capacity Engine](#18-ticket-categories-windows--capacity-engine)
19. [Publishing Readiness & Public Event Discovery](#19-publishing-readiness--public-event-discovery)
20. [Atomic Public Registration, QR Passes & Resend Delivery](#20-atomic-public-registration-qr-passes--resend-delivery)
21. [Event & Participant Management + CSV Export](#21-event--participant-management--csv-export)
22. [Platform Admin Console, Moderation & Audit Logging](#22-platform-admin-console-moderation--audit-logging)
23. [Application Routes Reference](#23-application-routes-reference)
24. [Environment Variables Reference](#24-environment-variables-reference)
25. [Local Development Setup](#25-local-development-setup)
26. [Supabase Remote Migration & Storage Setup Guide](#26-supabase-remote-migration--storage-setup-guide)
27. [Platform Admin Manual Bootstrap Guide](#27-platform-admin-manual-bootstrap-guide)
28. [Verification, Automated Tests & Concurrency QA](#28-verification-automated-tests--concurrency-qa)
29. [Deployment Guide (Vercel + Supabase)](#29-deployment-guide-vercel--supabase)
30. [Architectural Trade-Offs & Decisions](#30-architectural-trade-offs--decisions)
31. [Known Remote Prerequisites & Blockers](#31-known-remote-prerequisites--blockers)
32. [Documentation Index](#32-documentation-index)
33. [Assignment Compliance Reference](#33-assignment-compliance-reference)
34. [Submission & Repository Details](#34-submission--repository-details)

---

## 1. Executive Overview

**NIPRIX Event Management** enables organizations to run branded end-to-end event experiences without writing code. Organizers sign up, manage verified tenant workspaces, create online or in-person events, design rich multi-section landing pages with drag-and-drop ordering and switchable templates, configure custom dynamic registration forms (including private document uploads), define free ticket allocations with strict capacity ceilings, publish globally unique URLs, issue scannable QR registration passes, inspect and export participant rosters safely, and operate under a separate audited Platform Admin moderation layer.

---

## 2. Problem Statement & Product Vision

Many event platforms either force organizers into rigid forms with zero branding control or lack transactional seat guarantees during traffic bursts. **NIPRIX** solves both inside one cohesive TypeScript + PostgreSQL architecture:

- **For Organizers:** A calm, fast editorial dashboard (`Midnight Navy` & `Warm Ivory`) with server-side metrics, no-code landing page & registration builders, gallery/video media support, and formula-safe CSV exports.
- **For Attendees:** Zero-login public event pages (`/event/[slug]`) with live remaining seat counts, instant form feedback, idempotent submission, downloadable PNG QR passes, and safe visitor reporting.
- **For Platform Operators:** An isolated `/admin` console backed by immutable audit logs (`admin_audit_logs`), organization suspension controls, and trigger-protected event takedowns.

---

## 3. Key Highlights

- **Zero Client `service_role` Exposure:** Every dashboard query, participant read, attachment signed URL, and admin moderation call executes under session-scoped `@supabase/ssr` Auth + PostgreSQL RLS & `SECURITY DEFINER` RPCs.
- **Atomic Seat Reservation (`FOR UPDATE`):** Public registration locks `events` and `ticket_categories` in deterministic order inside PostgreSQL so concurrent submissions never oversell capacity.
- **Historical Answer Snapshot Integrity:** `registration_answers` stores immutable `field_key`, `field_label`, and `field_type` snapshots (`ON DELETE SET NULL`), preserving past responses even if questions change later.
- **Schema-Compatible Progressive Upgrades:** Forward-migration features (`000500`–`000900`) degrade gracefully when a database has only `000100`–`000400` applied.

---

## 4. Complete Core Feature Set

| Module | Key Capabilities |
| --- | --- |
| **Organization Auth & Workspace** | Email/password signup, PKCE email confirmation callback, login/logout, mandatory org logo upload (`niprix-event-media`), profile settings editor, `active`/`inactive`/`suspended` guard |
| **Organizer Dashboard** | Live total/active events, non-cancelled registration counts, upcoming spotlight, status breakdown, recent registrations, 14-day live velocity chart |
| **Event Management** | Create/edit/cancel/draft-delete events, server-side search/status/timeframe pagination (`25`/page), IANA timezone wall-clock math, online/offline mode, banner/logo upload & cleanup |
| **Landing Page Builder** | All 7 section types (`about`, `schedule`, `speakers`, `sponsors`, `venue`, `faqs`, `contact`), highlights, color palettes + contrast check, typography selector, desktop/mobile live preview |
| **Registration Form Builder** | 9 core field types (`short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`), presets, options editor, enable/required toggles, live test preview |
| **Ticket Categories & Capacity** | Free tiers bounded strictly by `events.max_capacity`, active toggle, per-tier & event windows, registration-floor checks |
| **Publishing & Public Discovery** | 3-group readiness evaluator, normalized globally unique `/event/[slug]` URLs, open/close registration toggles, SEO metadata, zero-login public view |
| **Participant Registration** | Atomic DB registration, unique `NIPRIX-YYYY-XXXXXXXX` code, 64-hex CSPRNG confirmation token, zero-PII confirmation pass, Resend email outbox tracking, SHA-256 rate limits & honeypot |
| **Participant Management & CSV** | Org-wide and per-event rosters, search, multi-filters, sort, pagination (`25`/page), detailed answer modal, ticket breakdown, formula-safe UTF-8 RFC-4180 CSV export (`5,000` row stream cap) |

---

## 5. Complete Bonus Feature Set

1. **3 Switchable Landing Page Templates:** `niprix-modern` (*Modern Conference*), `creative-festival` (*Creative Festival*), and `minimal-professional` (*Minimal Professional*) selectable in Appearance without losing sections, media, or registration config.
2. **Drag-and-Drop Section Reordering (`@dnd-kit`):** Pointer, touch, and keyboard reordering in `LandingPageSectionSidebar.tsx` alongside existing Up/Down accessibility controls.
3. **Downloadable QR Confirmation Ticket:** In-browser QR generation (`qrcode`) rendering a downloadable branded PNG confirmation pass on `/event/[slug]/confirmation/[confirmationToken]`.
4. **Custom Field Validation Rules:** Configurable `minLength`, `maxLength`, `min`, `max`, `allowedFileTypes`, and `maxFileSizeMb` validated identically across UI, Zod, and PostgreSQL (`000700`/`000800`).
5. **Registrations-Over-Time Analytics Charts:** 14-day live registration velocity charts (`RegistrationTrendCard`) on both `/dashboard` and `/dashboard/events/[eventId]/participants`.
6. **Multiple Event Gallery Images + Interactive Lightbox:** Up to 8 event gallery photos (`gallery_paths` in `000800`) with multi-upload, reorder, delete, Storage cleanup, and accessible lightbox modal.
7. **Promotional Video Embed:** Safe allowlisted YouTube (`youtube-nocookie.com`) and Vimeo (`player.vimeo.com`) parser (`parsePromoVideoEmbed`) with responsive embed and safe external link fallback.
8. **Online Meeting URL Support:** Conditional `onlineMeetingUrl` field for `eventMode === "online"` rendered safely as an external `"Join Online Session"` CTA.
9. **Custom Registration Private File Uploads (`'file'` field):** Visitors upload `PDF`/`JPEG`/`PNG`/`WebP` (`<= 5 MB`) exclusively into private bucket `niprix-participant-uploads` for active open events; org owners download via 60-second signed URLs (`getParticipantFileSignedUrlAction`).
10. **Platform Admin Panel & Public Event Reporting:** Isolated `/admin` console (`/admin/login`, `/admin`, `/admin/organizations`, `/admin/organizations/[organizationId]`, `/admin/events`, `/admin/reports`, `/admin/audit-logs`) + rate-limited visitor `"Report Event"` flow.

---

## 6. Visual Identity & UI/UX System

- **Palette (`src/styles/tokens.css`):**
  - Primary Canvas: Warm Ivory (`#FAF8F4` / `#FFFFFF`)
  - Authority Chrome: Midnight Navy (`#10192A` / `#172338`)
  - Interactive Accent: Royal Cobalt (`#465BC5`)
  - Urgent/Highlight Accent: Warm Coral (`#FF5D3A`)
- **Typography:** Display headings in `Instrument Serif` / `Manrope`, UI body in `Manrope` and `DM Sans` (`next/font/google`).
- **Motion:** `@gsap/react` + `gsap` (`ScrollTrigger`, `SplitText`), `framer-motion`, and `lenis` smooth scroll configured with `data-lenis-prevent` inside builder scroll containers.

---

## 7. Technology Stack & Dependency Matrix

| Package | Version (`package.json`) | Purpose |
| --- | --- | --- |
| `next` | `16.5.1` | App Router, Server Components, Server Actions, Route Handlers |
| `react` / `react-dom` | `19.3.1` | UI rendering & React Server Actions |
| `typescript` | `^5` | Strict static type checking |
| `tailwindcss` | `4.3.3` | Utility styling with CSS design tokens |
| `@supabase/supabase-js` & `@supabase/ssr` | `^2.120.0` / `^0.12.7` | PostgreSQL, Auth PKCE, RLS, Private/Public Storage |
| `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | `^6.3.1` / `^10.0.0` / `^3.2.2` | Accessible drag-and-drop section reordering |
| `react-hook-form` & `@hookform/resolvers` & `zod` | `^7.93.0` / `^7.0.12` / `^4.6.7` | Client & server validation schemas |
| `qrcode` | `^1.5.4` | QR confirmation pass generation |
| `resend` | `^6.43.1` | Confirmation email dispatch |
| `gsap`, `framer-motion`, `lenis`, `lucide-react` | `^3.15.1` / `^15.0.2` / `^1.3.30` / `^1.89.0` | Animations, smooth scrolling, and crisp SVG iconography |

---

## 8. High-Level Architecture

```text
Browser / Visitor                    Next.js 16.5 App Router                  Supabase (Mumbai)
─────────────────                    ───────────────────────                  ─────────────────
Public /event/[slug]  ────────────▶  Server Component (public client) ──────▶ RLS: published + approved + active org
Registration Submit   ────────────▶  submitPublicRegistrationAction   ──────▶ RPC: submit_public_registration (FOR UPDATE)
Private File Upload   ────────────▶  niprix-participant-uploads       ──────▶ Storage RLS: can_visitor_upload_registration_file
Report Event Modal    ────────────▶  reportPublicEventAction          ──────▶ RPC: submit_public_event_report (rate-limited)
Organizer Dashboard   ────────────▶  @supabase/ssr + connection()     ──────▶ RLS: current_organization_id() (active orgs only)
Platform Admin /admin ────────────▶  requirePlatformAdminContext()    ──────▶ platform_admins + SECURITY DEFINER Admin RPCs
```

---

## 9. Project Folder Structure

```text
src/
  app/
    (auth)/                         # /login, /signup, /onboarding/complete, /auth/callback
    admin/
      login/                        # Isolated platform operator login
      (console)/                    # /admin, /admin/organizations, /events, /reports, /audit-logs
    api/dashboard/participants/export/ # Streaming formula-safe UTF-8 CSV endpoint
    dashboard/
      events/                       # Directory, /new, /[eventId]/edit, page-builder, form-builder, tickets, publish, participants
      participants/                 # Organization-wide attendee roster
      settings/                     # Organization profile & logo settings
    event/[slug]/                   # Public event landing page & /confirmation/[confirmationToken]
  components/
    admin/                          # AdminShell, AdminLoginForm, AdminMutationDialogs, AdminAccessFallback
    dashboard/                      # MetricCard, EventCard, RegistrationTrendCard, Overview panels
    events/                         # EventForm, EventMediaUpload, EventGalleryUpload, EventsDirectoryClient
    page-builder/                   # LandingPageBuilder, LandingPageSectionSidebar (@dnd-kit), EventLandingPageRenderer
    participants/                   # ParticipantsWorkspace, ParticipantsTable, ParticipantDetailDialog (signed download)
    public/                         # PublicRegistrationSection, ConfirmationPassCard (QR PNG), ReportEventButton
    registration-form/              # RegistrationFormBuilder, FieldLibrary, FieldEditor, DynamicRegistrationForm
    tickets/                        # TicketsWorkspace
    publishing/                     # EventPublishWorkspace
  lib/
    admin/                          # queries.ts, actions.ts
    dashboard/                      # overview.ts, trends.ts, notifications.ts
    email/                          # resend.ts
    events/                         # validation.ts, queries.ts, formatting.ts, media-links.ts
    page-builder/                   # defaults.ts, validation.ts, queries.ts
    participants/                   # queries.ts, validation.ts, export.ts
    public-events/                  # queries.ts
    publishing/                     # readiness.ts, slug.ts, queries.ts
    registration/                   # validation.ts, qr.ts
    registration-form/              # defaults.ts, validation.ts, queries.ts
    supabase/                       # client.ts, server.ts, public.ts, storage.ts, schema-compat.ts, env.ts
    tickets/                        # capacity.ts, validation.ts, queries.ts
supabase/
  migrations/                       # 000100 through 000900 ordered SQL migrations
  tests/                            # database_rls.test.sql, storage_policies.test.sql
scripts/                            # 10 automated unit, RLS, Storage & concurrency verification scripts
docs/                               # Schema, security, storage & assignment compliance documentation
```

---

## 10. Database Architecture & Schema Summary

15 PostgreSQL tables (9 core multi-tenant tables from `000100` + 2 registration support tables from `000600` + 4 admin/moderation tables from `000900`):

- **Core Tenant Tables (`000100`):** `organizations`, `events`, `event_pages` (`UNIQUE(event_id)`), `event_sections`, `registration_forms` (`UNIQUE(event_id)`), `registration_fields`, `ticket_categories` (`UNIQUE(event_id, id)`), `registrations` (`COMPOSITE FK (event_id, ticket_category_id)`), `registration_answers` (`ON DELETE SET NULL` field ref + snapshot columns).
- **Outbox & Rate-Limiting (`000600`):** `registration_email_deliveries`, `registration_rate_limits` (salted SHA-256 fingerprints only).
- **Governance & Moderation (`000900`):** `platform_admins`, `organization_status_history`, `event_moderation_logs`, `event_reports`, `admin_audit_logs`.

See [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md) for full column types, constraints, and indexes.

---

## 11. Migration Order & Remote Sync Matrix

| File | Description | Remote Status Note |
| --- | --- | --- |
| `20261209000100_create_core_schema.sql` | 9 core tables, composite FKs, constraints, indexes | Applied remotely |
| `20261210000200_enable_rls_and_auth_trigger.sql` | `app_private` helpers, RLS policies, `auth.users` trigger | Applied remotely |
| `20261210000300_storage_policies.sql` | Storage RLS on `niprix-event-media` | Applied remotely |
| `20261210000400_restore_private_registration_grants.sql` | Restores `SELECT`-only grants on participant tables | Applied remotely |
| `20261210000500_public_event_availability_rpc.sql` | Transaction-wrapped public aggregate ticket availability RPC | Ready for ordered manual SQL Editor apply |
| `20261210000600_atomic_registration_and_confirmation.sql` | Transaction-wrapped atomic registration, confirmation & email outbox | Ready for ordered manual SQL Editor apply |
| `20261211000700_harden_registration_rpc_validation.sql` | Transaction-wrapped server/RPC validation rules (`min/max`, `email`, `phone`, `date`) | Ready for ordered manual SQL Editor apply |
| `20261211000800_bonus_media_templates_uploads.sql` | Meeting URL, promo video, `gallery_paths`, upload-slot rate limits & `storage.objects`-verified `'file'` uploads | Ready for ordered manual SQL Editor apply |
| `20261211000900_platform_admin_moderation_audit.sql` | Admin tables, hardened moderation trigger, transactional report review & audit RPCs | Ready for ordered manual SQL Editor apply |

---

## 12. Multi-Tenant Security, RLS & Least-Privilege Grants

- `app_private.current_organization_id()` returns the active organization ID only when `organizations.owner_user_id = auth.uid()` **and** `organizations.status = 'active'`.
- Inactive and suspended organizations are blocked both in Next.js (`src/app/dashboard/layout.tsx`, `src/app/onboarding/complete/page.tsx`) and inside PostgreSQL RLS.
- Anonymous visitors hold **zero** `SELECT`/`INSERT`/`UPDATE`/`DELETE` table privileges on `registrations`, `registration_answers`, `registration_email_deliveries`, `registration_rate_limits`, `event_reports`, and `admin_audit_logs`.
- See [`docs/DATABASE_SECURITY.md`](./docs/DATABASE_SECURITY.md) for the complete policy matrix.

---

## 13. Storage Buckets & Media Lifecycle

| Bucket ID | Visibility | Max Size | Allowed MIME Types | Object Path Convention |
| --- | --- | --- | --- | --- |
| `niprix-event-media` | `public = true` | `5 MB` | `image/jpeg`, `image/png`, `image/webp` | `organizations/{org_id}/branding/...` & `organizations/{org_id}/events/{event_id}/...` |
| `niprix-participant-uploads` | `public = false` | `5 MB` | `application/pdf`, `image/jpeg`, `image/png`, `image/webp` | `organizations/{org_id}/events/{event_id}/registrations/{uuid}/{filename}` |

Replacement and event draft deletion roll back failed DB saves and clean up orphaned Storage objects cleanly via `removeStorageMediaObjects` and `removeAllEventMediaObjects`. See [`docs/STORAGE_SETUP.md`](./docs/STORAGE_SETUP.md).

---

## 14. Organization Auth, Onboarding & Status Enforcement

- Organizations register on `/signup`, confirm email via `/auth/callback` (PKCE), and upload a mandatory organization logo on `/onboarding/complete`.
- `DashboardShell` and onboarding guards enforce `active` organization status on the server using `connection()` before rendering workspace routes.

---

## 15. Event Creation, Media Gallery & Promo Video Pipeline

- Wall-clock event timestamps convert cleanly to UTC using `Intl.DateTimeFormat` for the selected IANA timezone (`src/lib/events/validation.ts`).
- `online` mode conditionally accepts `onlineMeetingUrl` while clearing physical venue fields; `offline` mode requires venue name & address.
- Section F handles Banner, Logo, YouTube/Vimeo Promotional Video URL (`parsePromoVideoEmbed`), and up to 8 Gallery images (`EventGalleryUpload.tsx`) with reorder, delete, and rollback cleanup.

---

## 16. No-Code Landing Page Builder & Templates

- Supports all 7 sections (`about`, `schedule`, `speakers`, `sponsors`, `venue`, `faqs`, `contact`), `@dnd-kit` drag-and-drop + Up/Down reordering, per-section visibility toggles, highlights, custom color palettes with WCAG contrast indicator, curated fonts, and 3 switchable templates (`niprix-modern`, `creative-festival`, `minimal-professional`).

---

## 17. Dynamic Registration Form Builder & Private File Uploads

- Organizers configure up to 40 fields across 10 types (`short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`, `file`), quick presets, options, and validation rules.
- Fields already referenced by saved registrations cannot have their historical `fieldKey` altered silently, preserving `registration_answers` snapshot integrity.

---

## 18. Ticket Categories, Windows & Capacity Engine

- Organizers create free ticket categories where combined active ticket allocations never exceed `events.max_capacity`.
- Both event-wide (`events.registration_start_at`/`registration_end_at`) and per-tier windows resolve deterministically in `src/lib/tickets/capacity.ts`.

---

## 19. Publishing Readiness & Public Event Discovery

- `/dashboard/events/[eventId]/publish` runs `evaluateEventPublishReadiness()` across Basic Event Details, Landing Page, Ticket Categories, and Registration Form.
- Public pages load at `/event/[slug]` strictly via the sessionless anonymous Supabase client (`createPublicClient`), automatically respecting `status = 'published'`, `moderation_status = 'approved'`, and `organizations.status = 'active'`.

---

## 20. Atomic Public Registration, QR Passes & Resend Delivery

- Submissions trigger `submit_public_registration` (atomic event + ticket row locks, idempotency key dedup, rate limiting, server-side answer validation).
- Succeeding attendees redirect to `/event/[slug]/confirmation/[confirmationToken]`, rendering a printable/downloadable PNG QR ticket pass without exposing participant PII.
- Confirmation emails dispatch via `resend` when `RESEND_API_KEY` & `RESEND_FROM_EMAIL` are configured; outbox status is recorded separately so transient email errors never fail seat reservations.

---

## 21. Event & Participant Management + CSV Export

- Organizers inspect organization-wide (`/dashboard/participants`) and event-scoped (`/dashboard/events/[eventId]/participants`) rosters with 14-day trend charts, ticket-wise breakdown, search, multi-filters, detail modals (including historical archived answer snapshots + 60-second signed private attachment downloads), and formula-safe UTF-8 CSV streaming (`/api/dashboard/participants/export`).

---

## 22. Platform Admin Console, Moderation & Audit Logging

- Strictly separated under `/admin/login` and `/admin/*` using `public.platform_admins` verification (`requirePlatformAdminContext()`).
- Operators inspect global metrics, search/suspend/activate organizations with mandatory reasons, take down or restore events (trigger-protected against tenant overrides), triage visitor `event_reports`, and review immutable `admin_audit_logs`.

---

## 23. Application Routes Reference

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Platform showcase & navigation |
| `/signup`, `/login`, `/onboarding/complete`, `/auth/callback` | Public / Auth | Organization registration, verification, login, mandatory logo setup |
| `/dashboard` | Active Org | Live organizer overview, KPIs, 14-day velocity chart, spotlight |
| `/dashboard/events`, `/dashboard/events/new`, `.../edit` | Active Org | Searchable paginated event directory, create/edit/media/cancel/delete |
| `/dashboard/events/[eventId]/page-builder` | Active Org | No-code landing page builder (templates + `@dnd-kit` + live preview) |
| `/dashboard/events/[eventId]/form-builder` | Active Org | Dynamic registration form builder (10 field types + preview) |
| `/dashboard/events/[eventId]/tickets` | Active Org | Free ticket categories, seat caps & registration windows |
| `/dashboard/events/[eventId]/publish` | Active Org | Readiness checklist, publish controls, public URL sharing |
| `/dashboard/participants`, `.../events/[eventId]/participants` | Active Org | Attendee roster, analytics, attachment downloads & CSV export |
| `/dashboard/settings` | Active Org | Organization profile & logo settings |
| `/event/[slug]`, `/event/[slug]/confirmation/[token]` | Public | Public event landing page, registration, reporting, QR pass |
| `/admin/login`, `/admin`, `/admin/organizations`, `/admin/events`, `/admin/reports`, `/admin/audit-logs` | Platform Admin | Restricted platform operator console & immutable audit trail |

---

## 24. Environment Variables Reference

Copy `.env.example` to `.env.local` (never commit `.env.local`):

| Variable | Required | Exposure | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Client & Server | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Client & Server | Supabase Publishable (`anon`) API key (**never** put `service_role` here) |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Client & Server | Public origin (e.g., `http://localhost:3000` or Vercel domain) |
| `RESEND_API_KEY` | Optional (Email) | Server only | Resend API key for confirmation email dispatch |
| `RESEND_FROM_EMAIL` | Optional (Email) | Server only | Verified Resend sender identity |
| `NIPRIX_STORAGE_TEST_USER_A_EMAIL` / `_PASSWORD` | Testing | Local scripts only | Test Org A credentials for `npm run test:storage` |
| `NIPRIX_STORAGE_TEST_USER_B_EMAIL` / `_PASSWORD` | Testing | Local scripts only | Test Org B credentials for `npm run test:storage` |

---

## 25. Local Development Setup

```bash
git clone https://github.com/Nitintomar0/niprix-event-management.git
cd niprix-event-management
npm install
cp .env.example .env.local
# Populate NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local
npm run dev
```

Open `http://localhost:3000`.

---

## 26. Supabase Remote Migration & Storage Setup Guide

1. Open your **Supabase Dashboard -> SQL Editor**.
2. Execute all unapplied migration files in [`supabase/migrations/`](./supabase/migrations) in strict chronological order (`000100` through `000900` — if `000100`–`000400` are already applied, run `000500` -> `000600` -> `000700` -> `000800` -> `000900`).
3. Verify Supabase Storage buckets:
   - `niprix-event-media` (`public = true`, `5 MB` limit, `image/jpeg, image/png, image/webp`)
   - `niprix-participant-uploads` (`public = false`, `5 MB` limit, `application/pdf, image/jpeg, image/png, image/webp`)
4. Review Data API exposure notes in [`docs/DATABASE_SECURITY.md`](./docs/DATABASE_SECURITY.md).

---

## 27. Platform Admin Manual Bootstrap Guide

No public route can create an admin account. After applying `20261211000900_platform_admin_moderation_audit.sql`:

1. Create or choose a Supabase Auth user email in **Authentication -> Users**.
2. Run this SQL in **Supabase Dashboard -> SQL Editor**:
   ```sql
   INSERT INTO public.platform_admins (user_id, email, role)
   SELECT id, email, 'super_admin'
   FROM auth.users
   WHERE email = 'admin@your-domain.com'
   ON CONFLICT (user_id) DO UPDATE
   SET is_active = true, role = 'super_admin';
   ```
3. Sign in at `/admin/login`.

---

## 28. Verification, Automated Tests & Concurrency QA

| Command | Scope |
| --- | --- |
| `npx tsc --noEmit` | Full TypeScript strict type verification |
| `npm run lint` | ESLint & Next.js core web rules |
| `npm run build` | Production build across all static & dynamic routes |
| `npm run test:page-builder` | Page builder schemas, contrast, templates, media cleanup & sanitization |
| `npm run test:registration-form` | Dynamic form validation, `field_key` stability & preview constraints |
| `npm run test:tickets` | Capacity math, ceiling enforcement & window priority |
| `npm run test:publishing` | Slug validation & readiness evaluator across templates |
| `npm run test:registration` | Server-side submission prep, zero-PII checks & file-path enforcement |
| `npm run test:participants` | Search escaping, CSV formula sanitization & pagination params |
| `npm run test:bonus` | Bonus gallery, safe YouTube/Vimeo embed, templates, file answers & CSV attachment formatting |
| `npm run test:migrations` | Local static/structural security verification across pending migrations `000500`–`000900` & upload slot flow |
| `npm run test:e2e-security` | Cross-tenant isolation, active/suspended/taken-down checks & source safety |
| `npm run test:storage` | 14 live Storage RLS tests against Supabase using two authenticated owners + anon |
| `npm run test:registration-concurrency` | Parallel overselling & idempotency test against live `submit_public_registration` (pending remote `000600`+ apply) |

---

## 29. Deployment Guide (Vercel + Supabase)

1. Push repository to GitHub (`main` branch).
2. Import repository in Vercel (Next.js preset; Build Command `npm run build`).
3. Set Vercel Environment Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, and optional `RESEND_API_KEY` + `RESEND_FROM_EMAIL`.
4. Add your production Vercel URL to **Supabase Auth -> URL Configuration -> Redirect URLs** (`https://your-app.vercel.app/auth/callback`).

---

## 30. Architectural Trade-Offs & Decisions

- **PostgreSQL RPCs for Atomic Registration & Moderation:** Avoids race-condition double-booking under parallel HTTP requests without exposing `service_role` keys inside serverless functions.
- **Immutable Answer Snapshots (`registration_answers`):** Duplicates `field_key`/`field_label`/`field_type` alongside `ON DELETE SET NULL` foreign keys so organizer edits never corrupt past attendee records.
- **Explicit Migration Compatibility Guards (`schema-compat.ts`):** Prevents runtime crashes when new columns/tables (`000500`–`000900`) are staged before manual SQL Editor execution.

---

## 31. Known Remote Prerequisites & Blockers

- Migrations `000500`–`000900`, private bucket `niprix-participant-uploads`, `RESEND_API_KEY`, and initial `platform_admins` SQL insertion require manual execution in the connected Supabase / Resend dashboards before their live database flows become active remotely.

---

## 32. Documentation Index

- [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [`docs/DATABASE_SECURITY.md`](./docs/DATABASE_SECURITY.md)
- [`docs/STORAGE_SETUP.md`](./docs/STORAGE_SETUP.md)
- [`docs/ASSIGNMENT_COMPLIANCE_AUDIT.md`](./docs/ASSIGNMENT_COMPLIANCE_AUDIT.md)

---

## 33. Assignment Compliance Reference

Developed in fulfillment of the **Addon Shareware Private Limited** technical hiring assignment (*Event Management & Registration Platform*, December 8, 2026). Full item-by-item evidence is recorded in [`docs/ASSIGNMENT_COMPLIANCE_AUDIT.md`](./docs/ASSIGNMENT_COMPLIANCE_AUDIT.md).

---

## 34. Submission & Repository Details

- **Product:** NIPRIX Event Management
- **Repository:** [https://github.com/Nitintomar0/niprix-event-management](https://github.com/Nitintomar0/niprix-event-management)
- **Organization:** Addon Shareware Private Limited
