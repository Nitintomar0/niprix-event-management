"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  FileSpreadsheet,
  LayoutDashboard,
  LayoutTemplate,
  ListChecks,
  Ticket,
  Users,
} from "lucide-react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { HomeBrandMark } from "@/components/home/HomeBrandMark";
import { GoldArcMotifs } from "@/components/home/GoldArcMotifs";
import { cn } from "@/lib/utils";

const PLATFORM_CHECKLIST = [
  "Create & customize branded event landing pages",
  "Build dynamic registration forms with field rules",
  "Configure free ticket categories & capacity caps",
  "Manage attendees, answers & QR confirmation passes",
  "Track daily registration velocity & pass utilization",
  "Export filtered participant rosters safely to CSV",
] as const;

type PreviewTabId = "overview" | "builder" | "operations";

const PREVIEW_TABS: {
  id: PreviewTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  heading: string;
  subheading: string;
  tiles: { label: string; value: string; note: string }[];
  rows: { title: string; meta: string; status: string }[];
}[] = [
  {
    id: "overview",
    label: "Dashboard",
    icon: LayoutDashboard,
    heading: "Organizer Dashboard",
    subheading: "Illustrative workspace layout · Live data loads after sign-in",
    tiles: [
      { label: "Landing Templates", value: "3 Styles", note: "Modern · Festival · Minimal" },
      { label: "Form Fields", value: "10 Types", note: "Including file uploads" },
      { label: "Pass Pricing", value: "Free Tiers", note: "Event & pass windows" },
      { label: "Seat Engine", value: "Atomic", note: "Row-locked reservation" },
    ],
    rows: [
      { title: "Event Landing Page Builder", meta: "7 modular sections · Custom theme", status: "Ready" },
      { title: "Dynamic Registration Form", meta: "Validation rules · Live preview", status: "Active" },
      { title: "Public Registration & QR Pass", meta: "Idempotent key · Email delivery", status: "Verified" },
    ],
  },
  {
    id: "builder",
    label: "Page & Form",
    icon: LayoutTemplate,
    heading: "No-Code Page & Form Studio",
    subheading: "Illustrative builder controls · Drag-and-drop & live preview",
    tiles: [
      { label: "Page Sections", value: "7 Types", note: "Reorder & visibility" },
      { label: "Gallery Grid", value: "Up to 8", note: "With responsive lightbox" },
      { label: "Promo Video", value: "Embed", note: "YouTube & Vimeo allowlist" },
      { label: "Custom Theme", value: "Palette", note: "Fonts & contrast checks" },
    ],
    rows: [
      { title: "Hero, About & Schedule Blocks", meta: "Instant drag-and-drop ordering", status: "Builder" },
      { title: "Speakers, Sponsors & FAQ Grids", meta: "Structured JSONB persistence", status: "Saved" },
      { title: "Participant Attachment Field", meta: "Private bucket · Signed downloads", status: "Scoped" },
    ],
  },
  {
    id: "operations",
    label: "Participants",
    icon: Users,
    heading: "Attendee Roster & CSV Export",
    subheading: "Illustrative organizer operations · Formula-safe export",
    tiles: [
      { label: "Search & Filter", value: "Indexed", note: "Status, category & dates" },
      { label: "Answer Snapshots", value: "Preserved", note: "Immutable submission log" },
      { label: "QR Confirmation", value: "Instant", note: "Unique NIPRIX pass ID" },
      { label: "Roster Export", value: "RFC-4180", note: "Chunked safe CSV stream" },
    ],
    rows: [
      { title: "Participant Detail Inspector", meta: "Submitted answers & ticket tier", status: "Scoped" },
      { title: "Email Delivery Outbox Log", meta: "Resend status tracking per pass", status: "Tracked" },
      { title: "Multi-Tenant Isolation", meta: "PostgreSQL RLS active org guard", status: "Enforced" },
    ],
  },
];

export function FeatureShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeTab, setActiveTab] = useState<PreviewTabId>("overview");
  const reducedMotion = useReducedMotion();

  const currentTab =
    PREVIEW_TABS.find((tab) => tab.id === activeTab) ?? {
      id: "overview" as const,
      label: "Dashboard",
      icon: LayoutDashboard,
      heading: "Organizer Dashboard",
      subheading: "Illustrative workspace layout · Live data loads after sign-in",
      tiles: [
        { label: "Landing Templates", value: "3 Styles", note: "Modern · Festival · Minimal" },
        { label: "Form Fields", value: "10 Types", note: "Including file uploads" },
        { label: "Pass Pricing", value: "Free Tiers", note: "Event & pass windows" },
        { label: "Seat Engine", value: "Atomic", note: "Row-locked reservation" },
      ],
      rows: [
        { title: "Event Landing Page Builder", meta: "7 modular sections · Custom theme", status: "Ready" },
        { title: "Dynamic Registration Form", meta: "Validation rules · Live preview", status: "Active" },
        { title: "Public Registration & QR Pass", meta: "Idempotent key · Email delivery", status: "Verified" },
      ],
    };

  useGSAP(
    () => {
      registerGsapPlugins();
      const root = sectionRef.current;
      if (!root || reducedMotion) return;

      gsap.fromTo(
        "[data-feature-copy]",
        { y: 22, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.72,
          stagger: 0.09,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: root,
            start: "top 80%",
            once: true,
          },
        }
      );

      gsap.fromTo(
        "[data-feature-frame]",
        { y: 28, scale: 0.98, opacity: 0 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.9,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-feature-frame]",
            start: "top 84%",
            once: true,
          },
        }
      );
    },
    { scope: sectionRef, dependencies: [reducedMotion] }
  );

  return (
    <section
      ref={sectionRef}
      id="features"
      className="relative overflow-hidden bg-[#080807] py-18 text-[#F7F4ED] sm:py-24 lg:py-28"
    >
      {/* Subtle warm radial glow behind the product showcase frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[4%] top-1/2 h-[460px] w-[520px] -translate-y-1/2 rounded-full opacity-30 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(201,154,69,0.24) 0%, rgba(8,8,7,0) 70%)",
        }}
      />

      <div
        id="product-preview"
        className="relative z-10 mx-auto w-full max-w-[1260px] px-5 sm:px-7 lg:px-8"
      >
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Features Headline & Verified Capability Checklist */}
          <div className="lg:col-span-5">
            <div data-feature-copy="" className="mb-4 flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-8 bg-[#C99A45]" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D9AD5B]">
                Features
              </span>
            </div>

            <h2
              data-feature-copy=""
              className="font-editorial text-[2.45rem] leading-[1.04] tracking-[-0.02em] text-[#F7F4ED] sm:text-[3.05rem] lg:text-[3.3rem]"
            >
              Everything you need to run{" "}
              <span className="pr-2 italic text-[#E6BC67]">
                successful events.
              </span>
            </h2>

            <p
              data-feature-copy=""
              className="mt-5 max-w-md text-[15.5px] leading-[1.7] text-[#C9C4B9]"
            >
              Powerful, structured, and straightforward to operate — built for
              organizers, institutions, and growing event teams.
            </p>

            <ul
              data-feature-copy=""
              className="mt-6 space-y-3"
              aria-label="Core NIPRIX capabilities"
            >
              {PLATFORM_CHECKLIST.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[rgba(201,154,69,0.18)] text-[#D9AD5B]">
                    <Check className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                  <span className="text-[14.5px] leading-snug text-[#EAE5DA]">
                    {item}
                  </span>
                </li>
              ))}
            </ul>

            <div data-feature-copy="" className="mt-8">
              <Link
                href="/dashboard"
                className="home-gold-cta inline-flex min-h-11 items-center gap-2 rounded-full px-6 text-[13.5px] font-semibold"
              >
                <span>Explore Live Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Right Column: Interactive Framed Dark Obsidian & Gold Product Preview */}
          <div className="lg:col-span-7">
            <div
              data-feature-frame=""
              className="relative rounded-2xl border border-[rgba(216,177,105,0.34)] bg-[#11110F] p-3.5 shadow-[0_30px_80px_-28px_rgba(201,154,69,0.24)] sm:p-5"
            >
              {/* Frame Top Chrome */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(216,177,105,0.16)] pb-3.5">
                <HomeBrandMark compact />

                <div className="flex flex-wrap items-center gap-1.5">
                  {PREVIEW_TABS.map((tab) => {
                    const TabIcon = tab.icon;
                    const isSelected = tab.id === activeTab;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-medium transition-colors",
                          isSelected
                            ? "bg-[rgba(201,154,69,0.2)] text-[#F1CB7A] ring-1 ring-[rgba(216,177,105,0.45)]"
                            : "bg-[#171714] text-[#918B80] hover:text-[#F7F4ED]"
                        )}
                      >
                        <TabIcon className="h-3.5 w-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inner Product Composition */}
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
                {/* Compact Authentic Sidebar Rail */}
                <aside
                  aria-label="Workspace navigation preview"
                  className="hidden rounded-xl border border-[rgba(216,177,105,0.14)] bg-[#171714] p-3 md:col-span-4 md:block"
                >
                  <p className="mb-2.5 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#918B80]">
                    Workspace Modules
                  </p>
                  <ul className="space-y-1 text-xs">
                    {[
                      { icon: LayoutDashboard, label: "Dashboard", active: activeTab === "overview" },
                      { icon: CalendarDays, label: "Events Directory", active: false },
                      { icon: LayoutTemplate, label: "Landing Builder", active: activeTab === "builder" },
                      { icon: ListChecks, label: "Form Builder", active: activeTab === "builder" },
                      { icon: Ticket, label: "Ticket Passes", active: false },
                      { icon: Users, label: "Participants", active: activeTab === "operations" },
                      { icon: FileSpreadsheet, label: "CSV Export", active: activeTab === "operations" },
                    ].map((navItem) => {
                      const NavIcon = navItem.icon;
                      return (
                        <li
                          key={navItem.label}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg px-2.5 py-2",
                            navItem.active
                              ? "bg-[rgba(201,154,69,0.16)] font-semibold text-[#F1CB7A]"
                              : "text-[#C9C4B9]/80"
                          )}
                        >
                          <NavIcon className="h-3.5 w-3.5 text-[#C99A45]" />
                          <span>{navItem.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </aside>

                {/* Active Workspace Preview Body */}
                <div className="space-y-4 md:col-span-8">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#F7F4ED]">
                        {currentTab.heading}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#918B80]">
                        {currentTab.subheading}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(216,177,105,0.28)] bg-[#171714] px-2.5 py-1 text-[10.5px] font-medium text-[#D9AD5B]">
                      <BarChart3 className="h-3 w-3" />
                      Preview UI
                    </span>
                  </div>

                  {/* 4 Structured Capability Cards */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {currentTab.tiles.map((tile) => (
                      <div
                        key={tile.label}
                        className="rounded-xl border border-[rgba(216,177,105,0.16)] bg-[#171714] p-3"
                      >
                        <p className="text-[11px] font-medium text-[#918B80]">
                          {tile.label}
                        </p>
                        <p className="mt-1 font-editorial text-xl leading-none text-[#F1CB7A]">
                          {tile.value}
                        </p>
                        <p className="mt-1.5 text-[10.5px] text-[#C9C4B9]/80">
                          {tile.note}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Subtle Gold Trajectory Strip + Implemented Flow Status */}
                  <div className="rounded-xl border border-[rgba(216,177,105,0.16)] bg-[#171714] p-3.5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C99A45]">
                        Event Lifecycle Coverage
                      </span>
                      <span className="text-[11px] text-[#918B80]">
                        Draft → Published → Confirmation
                      </span>
                    </div>

                    {/* Visual Gold Wave Graph Motif */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 420 68"
                      fill="none"
                      className="mb-3 h-12 w-full"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M0 56C45 54 78 36 128 38C185 40 218 20 278 24C334 27 372 10 420 8L420 68L0 68Z"
                        fill="url(#niprixDashArea)"
                      />
                      <path
                        d="M0 56C45 54 78 36 128 38C185 40 218 20 278 24C334 27 372 10 420 8"
                        stroke="#D9AD5B"
                        strokeWidth="2"
                      />
                      <defs>
                        <linearGradient id="niprixDashArea" x1="0" y1="8" x2="0" y2="68" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#D9AD5B" stopOpacity="0.28" />
                          <stop offset="100%" stopColor="#D9AD5B" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                    </svg>

                    <div className="divide-y divide-[rgba(216,177,105,0.12)]">
                      {currentTab.rows.map((row) => (
                        <div
                          key={row.title}
                          className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[#F7F4ED]">
                              {row.title}
                            </p>
                            <p className="truncate text-[11px] text-[#918B80]">
                              {row.meta}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full border border-[rgba(216,177,105,0.28)] bg-[#1D1C18] px-2.5 py-0.5 text-[10px] font-semibold text-[#E5B964]">
                            {row.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <GoldArcMotifs
        variant="features"
        className="pointer-events-none absolute bottom-0 left-0 h-20 w-full opacity-55 sm:h-24"
      />
    </section>
  );
}
