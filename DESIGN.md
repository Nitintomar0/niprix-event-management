# NIPRIX Event Management — Design System & UI Architecture Guide

Reference specification for the **NIPRIX Event Management** SaaS platform. All upcoming phases (database integration, authentication, event workflows, ticketing) must adhere to the tokens, component patterns, and interaction standards defined here.

---

## 1. Brand Identity

- **Product Name**: NIPRIX Event Management (short wordmark: **NIPRIX**)
- **Positioning**: Contemporary editorial event management and registration platform engineered for teams hosting conferences, executive forums, and multi-track workshops.
- **Design Tone**: Calm editorial authority paired with commercial SaaS precision—drawing inspiration from Linear's spatial discipline, Stripe's tabular clarity, Luma's refined event presentation, and Splash's cohesive branded storytelling.
- **Visual Signature**: Midnight Ink (`#172338`), Warm Ivory (`#F5F2EB`), Pure White (`#FFFFFF`), Royal Cobalt (`#465BC5`), Burnt Coral (`#C77B59`), and Soft Stone (`#E5E0D7`).

---

## 2. Color Usage & Tokens

All colors live in `src/styles/tokens.css` and are exposed via Tailwind v4 `@theme inline` in `src/app/globals.css`.

| Token | Value | Usage |
|---|---|---|
| `--color-ivory` (`--bg-canvas`) | `#f5f2eb` | Warm ivory canvas across public and organizer shells |
| `--bg-surface` | `#ffffff` | Primary cards, data tables, sidebar, drawers, modals |
| `--bg-surface-muted` | `#efece5` | Secondary table headers, filter wells, subtle badges |
| `--color-ink-900` | `#172338` | Midnight Ink for headings, primary text, dark editorial panels |
| `--color-cobalt-600` / `700` | `#465bc5` / `#384ab0` | Royal Cobalt for primary CTAs, active links, progress fills |
| `--color-coral-500` / `600` | `#c77b59` / `#a85e3e` | Burnt Coral restrained strictly to high-signal accents and alerts |
| `--color-stone` (`--border-subtle`) | `#e5e0d7` | Crisp 1px architectural borders and section dividers |
| `--color-stone-strong` | `#d4cec3` | Input borders, hover borders, elevated separators |
| `--text-secondary` | `#465166` | Body prose, descriptions, secondary table metadata |
| `--text-muted` | `#6a7487` | Micro labels, column headers, dates, helper copy |

### Semantic Status Palette
- **Success / Active / Checked In**: `#157347` on `#ECF7F1` (`border #BCE3CE`)
- **Information / Upcoming / Confirmed**: `#384AB0` on `#EEF1FA` (`border #CFD7F2`)
- **Warning / Waitlisted**: `#A85E3E` on `#FAF0EC` (`border #EED4C8`)
- **Error / Cancelled**: `#B42318` on `#FEF3F2` (`border #FECDCA`)
- **Draft**: `#465166` on `#EFECE5` (`border #E5E0D7`)
- **Completed**: `#172338` on `#F5F2EB` (`border #D4CEC3`)

---

## 3. Typography Scale

Loaded via `next/font/google` in `src/app/layout.tsx` (zero external runtime CSS font imports):

- **Primary UI Font (`--font-dm-sans`, `font-sans`)**: `DM Sans` (400, 500, 600, 700) — all UI controls, body copy, table cells, and `tabular-nums` metadata.
- **Display Font (`--font-manrope`, `font-display`)**: `Manrope` (500, 600, 700) — selected headings, metric figures, and brand wordmark.
- **Editorial Accent Font (`--font-instrument-serif`, `font-serif`)**: `Instrument Serif` (400 normal & italic) — reserved exclusively for selected public homepage hero accents and public event landing previews (never inside the organizer dashboard).

| Role | Font Family | Size / Line Height | Weight |
|---|---|---|---|
| Public Hero Headline (`h1`) | `Manrope` + `Instrument Serif` accent | `2.5rem–3.75rem` / `1.06` | `600` |
| Dashboard Page Heading (`h1`) | `Manrope` | `1.5rem–1.875rem` / `1.2` | `600` |
| Section Heading (`h2`) | `Manrope` | `1.125rem–1.375rem` / `1.3` | `600` |
| Card Title (`h3`) | `Manrope` | `0.9375rem–1.0625rem` / `1.35` | `600` |
| Metric Value | `Manrope` (`tabular-nums`) | `1.5rem–2rem` / `1.1` | `600` |
| Body / Table Cell | `DM Sans` | `0.875rem` / `1.5` | `400–500` |
| Micro Label / Eyebrow | `DM Sans` (`uppercase`, `tracking-[0.1em]`) | `0.6875rem–0.75rem` | `500–600` |

---

## 4. Spacing Rules

- **Base Grid**: `4px` increments (`16px`, `20px`, `24px`, `32px`).
- **Public Homepage**: Container max-width `1220px`, generous section rhythm (`72px–112px`).
- **Organizer Workspace Shell**:
  - Desktop sidebar width: `248px` (`--sidebar-width`).
  - Top header height: `60px` (`--header-height`).
  - Page container max-width: `1320px`, responsive horizontal padding (`16px` mobile, `24px` tablet, `32px` desktop).

---

## 5. Component Principles

- **Border-First Architecture**: Crisp `1px` Soft Stone borders (`--border-subtle`) and subtle elevation (`--shadow-xs`, `--shadow-sm`) replace heavy drop shadows and glass blurs.
- **Consistent Geometry**: Inputs, buttons, and filter controls share a `40px` (`h-10`) height target (or `36px` compact desktop toolbar controls) with `--radius-md` (`10px`). Cards use `--radius-xl` (`18px`) or `--radius-lg` (`14px`).
- **Button Hierarchy**: Primary actions use Royal Cobalt (`#465BC5`) or Midnight Ink (`#172338`); secondary actions use White surface with Soft Stone border.
- **Honest UI**: Zero buttons or toggles that fabricate unimplemented backend saves or authentication flows.

---

## 6. Navigation Patterns

- **Unified Route Architecture**:
  - Public Product Homepage: `/`
  - Organizer Application: `/dashboard`, `/dashboard/events`, `/dashboard/participants`, `/dashboard/settings`
- **Homepage Navigation**: Top navbar exposes `NIPRIX Event Management` brand link (`/`), section links (`Product`, `Features`, `Workflow`, `Event Pages`), and a prominent `Open Dashboard` CTA (`/dashboard`).
- **Dashboard Navigation**:
  - `NIPRIX` logo in `AppSidebar` navigates back to `/`.
  - Sidebar provides `Overview` (`/dashboard`), `Events` (`/dashboard/events`), `Participants` (`/dashboard/participants`), `Settings` (`/dashboard/settings`), plus an explicit `Public Homepage` link (`/`).
  - Top `AppHeader` provides breadcrumb path, `⌘K` Quick Navigation modal (supporting both `/` and all `/dashboard/*` routes while ignoring keystrokes inside form fields), `NotificationButton`, and `ProfileMenu`.

---

## 7. Responsive Behavior

Validated across `1440px`, `1280px`, `1024px`, `768px`, `390px`, and `360px`:
- **Zero Horizontal Overflow**: `overflow-x-clip` on root shells; wide data tables scroll inside `data-lenis-prevent` wrappers.
- **Mobile Drawer**: Below `1024px`, `AppSidebar` collapses into `MobileSidebarDrawer` with backdrop scrim, `Escape` key support, and `40px+` touch targets.
- **Intentional Mobile Reflow**: Filter bars stack cleanly, summary strips collapse to 2-column grids, and cards stack single-column without compressed text.

---

## 8. Animation Guidelines

- **Public Homepage (`/`)**: Stronger editorial motion using GSAP `SplitTextReveal`, `ScrollReveal`, `StaggerGroup`, and `ImageReveal`.
- **Organizer Workspace (`/dashboard/*`)**: Fast, purposeful, restrained motion (`PageHeading` subtle reveal, Framer Motion `layoutId` sidebar indicator, dropdowns, modals, and drawer transitions) without slowing down data scanning.
- **Strict Separation**: Never animate the same CSS properties with GSAP and Framer Motion on the same DOM node.
- **Lenis**: Single global instance synced to GSAP ticker (`autoRaf: false`); nested scroll containers and tables apply `data-lenis-prevent`.

---

## 9. Accessibility Guidelines

- Semantic landmarks (`<header>`, `<nav>`, `<aside>`, `<main>`, `<footer>`, `<table>`).
- Visible Royal Cobalt focus rings (`focus-visible:ring-2 focus-visible:ring-ring`).
- Proper `aria-current="page"`, `aria-expanded`, `aria-haspopup`, `role="dialog"`, `role="listbox"`, and `role="switch"` attributes.
- Full `prefers-reduced-motion` support across GSAP, Lenis, and Framer Motion (`<MotionConfig reducedMotion="user">`).

---

## 10. Design Do's and Don'ts

**Do:**
- Use Warm Ivory (`#F5F2EB`) as a calm architectural backdrop behind crisp Pure White (`#FFFFFF`) workspace cards.
- Reserve `Instrument Serif` for editorial hero moments and public event landing previews on `/`.
- Keep Burnt Coral (`#C77B59`) restrained to live indicators, unread alerts, and near-capacity thresholds.

**Don't:**
- Don't use `Instrument Serif` in dashboard tables, forms, or sidebar navigation.
- Don't stack identical rainbow-colored metric cards with oversized icons.
- Don't use glassmorphism everywhere or decorative glowing blobs.
