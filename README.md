# NIPRIX Event Management

**NIPRIX Event Management** is an editorial Event Management & Registration SaaS platform built with Next.js App Router, TypeScript (strict mode), Tailwind CSS v4, GSAP, Lenis, Framer Motion, and Supabase SSR.

---

## Application Routes

- `/` — Public product showcase & landing experience preview
- `/dashboard` — Organizer workspace overview
- `/dashboard/events` — Events directory (search, status/timeframe filters, grid/table views)
- `/dashboard/participants` — Attendee roster (summary ledger, multi-filter search, responsive table)
- `/dashboard/settings` — Organization profile & preferences preview

> **Current Phase**: UI foundation, design system, and Supabase SSR client setup are configured. Database schemas, migrations, authentication, and live CRUD persistence will be added in subsequent phases.

---

## Supabase Client Setup

Supabase clients live under `src/lib/supabase/` with strict separation between browser and server execution contexts:

- **`src/lib/supabase/env.ts`** — Validates `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` at runtime without printing secret or variable values.
- **`src/lib/supabase/client.ts`** — Browser-only client (`"use client"`) created via `createBrowserClient` from `@supabase/ssr`.
- **`src/lib/supabase/server.ts`** — Server-only request-scoped client created via `createServerClient` from `@supabase/ssr` using Next.js asynchronous `await cookies()` (`getAll` / `setAll`) from `next/headers`.

Database TypeScript types are intentionally omitted until PostgreSQL migrations are applied and typed schemas are generated directly from the database.

---

## Environment Variables

1. Copy `.env.example` to `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

2. Populate the two public Supabase values from your Supabase Dashboard (**Project Settings → API**):

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
   ```

---

## Security Notes

- **Never expose `service_role` or secret keys**: Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are used by the application's browser and SSR clients. Never prefix `service_role` keys with `NEXT_PUBLIC_` or embed them in client-reachable files.
- **Git exclusion**: `.gitignore` ignores all `.env*` files while explicitly allowing `!.env.example`, keeping `.env.local` out of version control.
- **Server/Browser separation**: Keep `src/lib/supabase/server.ts` strictly on the server (Server Components, Route Handlers, Server Actions) and `src/lib/supabase/client.ts` strictly in Client Components.
- **Row-Level Security (RLS)**: Because publishable keys are safe for browser use only when backed by strict PostgreSQL Row-Level Security policies, all future tables must enforce RLS before live data access is enabled.

---

## Local Development & Verification

```bash
npm run dev -- --port 3000   # Start local development server
npm run lint                 # Run ESLint
npx tsc --noEmit             # Run TypeScript strict type-checking
npm run build                # Build optimized production bundle
```

For full visual, typographic, color, and motion specifications, see [DESIGN.md](./DESIGN.md).
