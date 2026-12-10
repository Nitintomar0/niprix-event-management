import type { DashboardEventRow, FeatureSpec } from "@/types/ui";

export const HERO_HIGHLIGHTS = [
  { label: "Event Pages", value: "Editorial & Branded" },
  { label: "Registration", value: "Tiered Pass Controls" },
  { label: "Operations", value: "Real-Time Roster Views" },
] as const;

export const DASHBOARD_PREVIEW_METRICS = [
  {
    label: "Active Programs",
    value: "2",
    delta: "Registration open",
    tone: "cobalt" as const,
  },
  {
    label: "Total Registrations",
    value: "5,682",
    delta: "+14.6% this quarter",
    tone: "ink" as const,
  },
  {
    label: "Upcoming Slate",
    value: "4",
    delta: "Next in 5 days",
    tone: "coral" as const,
  },
] as const;

export const DASHBOARD_PREVIEW_EVENTS: DashboardEventRow[] = [
  {
    id: "evt-01",
    name: "Apex Systems Summit 2026",
    dateLabel: "Dec 14 – 16 · San Francisco",
    venue: "Moscone West, Hall B",
    capacityUsed: 1840,
    capacityTotal: 2000,
    status: "Active",
  },
  {
    id: "evt-02",
    name: "FinTech Architecture Forum",
    dateLabel: "Jan 19, 2027 · New York",
    venue: "Pier 57 Auditorium",
    capacityUsed: 912,
    capacityTotal: 1000,
    status: "Active",
  },
  {
    id: "evt-03",
    name: "Developer Experience Workshop",
    dateLabel: "Feb 04 – 05 · Austin",
    venue: "Brazos Hall, Wings A–D",
    capacityUsed: 425,
    capacityTotal: 600,
    status: "Upcoming",
  },
];

export const PRODUCT_FEATURES: FeatureSpec[] = [
  {
    id: "feat-pages",
    category: "Brand Presence",
    title: "Editorial Event Landing Pages",
    description:
      "Present flagship conferences and executive roundtables with bespoke typography, clear schedules, and cohesive venue storytelling.",
    metric: "Luma-inspired clarity",
    iconName: "sparkles",
  },
  {
    id: "feat-passes",
    category: "Ticketing",
    title: "Structured Pass Categories",
    description:
      "Separate Executive, Standard Delegate, Workshop, and Speaker allocations with crisp capacity thresholds and waitlist visibility.",
    metric: "Multi-tier ready",
    iconName: "ticket",
  },
  {
    id: "feat-roster",
    category: "Attendees",
    title: "Instant Participant Filtering",
    description:
      "Search thousands of registrants by pass serial, company, event, or check-in status from a calm, high-density table.",
    metric: "Fast roster scanning",
    iconName: "activity",
  },
  {
    id: "feat-schedules",
    category: "Programs",
    title: "Multi-Track Program Slate",
    description:
      "Track active, upcoming, draft, and completed events side-by-side with venue details, track counts, and utilization bars.",
    metric: "Grid & table views",
    iconName: "calendar",
  },
  {
    id: "feat-governance",
    category: "Organization",
    title: "Unified Workspace Identity",
    description:
      "Manage organization branding, operational contacts, timezones, and regional defaults from one centralized configuration hub.",
    metric: "Team-ready shell",
    iconName: "shield",
  },
  {
    id: "feat-consistency",
    category: "Design Craft",
    title: "Calm Operational Hierarchy",
    description:
      "Built on Warm Ivory, Midnight Ink, and Royal Cobalt surfaces so organizers spot priorities immediately without visual clutter.",
    metric: "Zero noise UI",
    iconName: "layers",
  },
];

export const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Shape the Event Identity",
    description:
      "Establish dates, venue tracks, and editorial cover framing in a focused program overview before opening passes.",
    meta: "Program Blueprint",
  },
  {
    step: "02",
    title: "Organize Registrations & Tiers",
    description:
      "Monitor delegate velocity across Executive, Standard, Workshop, and Speaker categories with clear capacity signals.",
    meta: "Roster & Telemetry",
  },
  {
    step: "03",
    title: "Coordinate On-Site Operations",
    description:
      "Filter confirmed and waitlisted attendees in seconds and keep venue leads aligned with live workspace notifications.",
    meta: "Check-In Readiness",
  },
] as const;
