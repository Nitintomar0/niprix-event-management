import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, History, Inbox } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { EmptyState } from "@/components/common/EmptyState";
import { EventCard } from "@/components/dashboard/EventCard";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/DataTable";
import { RegistrationActivityCard } from "@/components/dashboard/RegistrationActivityCard";
import { RegistrationTrendCard } from "@/components/dashboard/RegistrationTrendCard";
import { DashboardOverviewError } from "@/components/dashboard/DashboardOverviewError";
import { DashboardOverviewHeader } from "@/components/dashboard/overview/DashboardOverviewHeader";
import {
  DashboardMetricGrid,
  type OverviewMetricItem,
} from "@/components/dashboard/overview/DashboardMetricGrid";
import { NextEventSpotlight } from "@/components/dashboard/overview/NextEventSpotlight";
import { UpcomingEventsSection } from "@/components/dashboard/overview/UpcomingEventsSection";
import { ScrollReveal } from "@/components/animations/ScrollReveal";
import { getDashboardOverviewData } from "@/lib/dashboard/overview";
import DashboardOverviewLoading from "@/app/dashboard/loading";
import type { LiveRecentRegistration } from "@/types/dashboard";

export const instant = false;

const RECENT_REGISTRATION_COLUMNS: DataTableColumn<LiveRecentRegistration>[] = [
  {
    key: "participant",
    header: "Participant",
    render: (row) => (
      <div className="min-w-0">
        <p className="truncate font-medium text-ink-900">
          {row.participantName}
        </p>
        <p className="truncate text-xs text-[var(--text-muted)]">{row.email}</p>
      </div>
    ),
  },
  {
    key: "event",
    header: "Event",
    render: (row) => (
      <Link
        href={`/dashboard/events/${row.eventId}/participants`}
        className="truncate text-xs font-medium text-ink-800 hover:text-cobalt-700 hover:underline"
      >
        {row.eventName}
      </Link>
    ),
  },
  {
    key: "ticket",
    header: "Ticket",
    render: (row) => (
      <span className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-800">
        {row.ticketCategoryName}
      </span>
    ),
  },
  {
    key: "registered",
    header: "Registered",
    render: (row) => (
      <span className="text-xs text-[var(--text-secondary)] tabular-nums">
        {row.registeredAtLabel}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => {
      const badgeStyles: Record<LiveRecentRegistration["status"], string> = {
        confirmed: "border-[#157347]/20 bg-[#157347]/10 text-[#157347]",
        checked_in: "border-cobalt-200 bg-cobalt-50 text-cobalt-700",
        pending: "border-[var(--border-default)] bg-surface-muted text-ink-700",
        waitlisted: "border-coral-200 bg-coral-50 text-coral-600",
        cancelled: "border-[#b42318]/20 bg-[#b42318]/10 text-[#b42318]",
      };
      const labels: Record<LiveRecentRegistration["status"], string> = {
        confirmed: "Confirmed",
        checked_in: "Checked In",
        pending: "Pending",
        waitlisted: "Waitlisted",
        cancelled: "Cancelled",
      };

      return (
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${badgeStyles[row.status]}`}
        >
          {labels[row.status]}
        </span>
      );
    },
  },
];

async function LiveDashboardOverview() {
  const result = await getDashboardOverviewData();

  if (!result.ok) {
    if (result.kind === "unauthenticated") {
      redirect("/login");
    }

    if (result.kind === "missing_organization") {
      redirect("/onboarding/complete");
    }

    if (result.kind === "restricted") {
      return null;
    }

    return (
      <PageContainer>
        <DashboardOverviewError />
      </PageContainer>
    );
  }

  const {
    organization,
    currentDateLabel,
    counts,
    spotlightEvent,
    upcomingEvents,
    pastEvents,
    statusBreakdown,
    registrationTrend,
    recentRegistrations,
  } = result.data;

  const metrics: OverviewMetricItem[] = [
    {
      id: "total-events",
      label: "Total Events",
      value: counts.totalEvents.toLocaleString(),
      helper: "Draft, published & cancelled",
      signal: "navy",
      tone: "gold",
      iconKey: "calendar",
    },
    {
      id: "active-events",
      label: "Active Events",
      value: counts.activeEvents.toLocaleString(),
      helper: "Published & running or ahead",
      signal: "blue",
      tone: "cobalt",
      iconKey: "bolt",
    },
    {
      id: "total-registrations",
      label: "Total Registrations",
      value: counts.totalRegistrations.toLocaleString(),
      helper: "Excludes cancelled registrations",
      signal: "blue",
      tone: "violet",
      iconKey: "users",
    },
    {
      id: "upcoming-events",
      label: "Upcoming Events",
      value: counts.upcomingEvents.toLocaleString(),
      helper: "Scheduled ahead · Excludes cancelled",
      signal: "orange",
      tone: "rose",
      iconKey: "layers",
    },
  ];

  return (
    <div className="relative overflow-x-clip">
      {/* Subtle sunlit ivory-champagne ambient light at the top of the workspace */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[340px] bg-[radial-gradient(ellipse_62%_75%_at_86%_-8%,rgba(247,234,208,0.68),rgba(245,242,234,0)_70%)]"
      />

      <PageContainer className="relative z-10 space-y-6 py-5 sm:py-6">
        {/* Welcome Header */}
        <DashboardOverviewHeader
          organizationName={organization.organizationName}
          currentDateLabel={currentDateLabel}
        />

        {/* 2x2 Metrics Grid + Dark Next Event Spotlight */}
        <section
          aria-label="Key Organization Metrics and Next Event Spotlight"
          className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch"
        >
          <div className="xl:col-span-7">
            <DashboardMetricGrid metrics={metrics} />
          </div>

          <div className="xl:col-span-5">
            <NextEventSpotlight spotlightEvent={spotlightEvent} />
          </div>
        </section>

        {/* Upcoming Events Slate */}
        <UpcomingEventsSection
          upcomingEvents={upcomingEvents}
          totalEvents={counts.totalEvents}
        />

        {/* Past Events */}
        <ScrollReveal>
          <section aria-labelledby="past-events-heading" className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#9A7230]">
                  Archive
                </p>
                <h2
                  id="past-events-heading"
                  className="mt-0.5 font-serif text-[1.75rem] leading-[1.12] tracking-[-0.01em] text-[var(--overview-text-primary)]"
                >
                  Past Events
                </h2>
                <p className="mt-1 text-sm text-[var(--overview-text-secondary)]">
                  Completed or historical event programs for your organization.
                </p>
              </div>

              <Link
                href="/dashboard/events?timeframe=past"
                className="group inline-flex items-center gap-1.5 self-start text-xs font-semibold text-[var(--overview-text-primary)] transition-colors hover:text-[#9A7230] sm:self-end"
              >
                <span>View archive</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            </div>

            {pastEvents.length === 0 ? (
              <EmptyState
                icon={History}
                title="No past events yet"
                description="Completed events will appear here automatically once their scheduled end time passes."
                className="rounded-2xl border-solid border-[var(--overview-divider)] bg-[var(--overview-card-bg)]"
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {pastEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    footer={
                      <div className="flex items-center justify-between text-xs">
                        <Link
                          href={`/dashboard/events/${event.id}/participants`}
                          className="font-medium text-cobalt-700 hover:underline"
                        >
                          Participants
                        </Link>
                        <Link
                          href={`/dashboard/events/${event.id}/edit`}
                          className="font-semibold text-ink-900 hover:underline"
                        >
                          View Details →
                        </Link>
                      </div>
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </ScrollReveal>

        {/* Registration Breakdown + Recent Registrations */}
        <ScrollReveal>
          <section
            aria-label="Registration Status Breakdown and Recent Registrations"
            className="grid grid-cols-1 gap-5 lg:grid-cols-12"
          >
            <div className="lg:col-span-5">
              <RegistrationActivityCard breakdown={statusBreakdown} />
            </div>

            <div className="flex flex-col space-y-4 lg:col-span-7">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#9A7230]">
                    Pipeline
                  </p>
                  <h2 className="mt-0.5 font-serif text-[1.75rem] leading-[1.12] tracking-[-0.01em] text-[var(--overview-text-primary)]">
                    Recent Registrations
                  </h2>
                  <p className="mt-1 text-sm text-[var(--overview-text-secondary)]">
                    Latest participant sign-ups submitted across your events.
                  </p>
                </div>

                <Link
                  href="/dashboard/participants"
                  className="group inline-flex items-center gap-1.5 self-start text-xs font-semibold text-[var(--overview-text-primary)] transition-colors hover:text-[#9A7230] sm:self-end"
                >
                  <span>Full directory</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </Link>
              </div>

              {recentRegistrations.length === 0 ? (
                <EmptyState
                  icon={Inbox}
                  title="No registrations recorded yet"
                  description="New participant submissions and ticket reservations for your published events will appear here in real time."
                  className="flex-1 rounded-2xl border-solid border-[var(--overview-divider)] bg-[var(--overview-card-bg)]"
                />
              ) : (
                <DataTable
                  columns={RECENT_REGISTRATION_COLUMNS}
                  data={recentRegistrations}
                  rowKey={(row) => row.id}
                  caption="Recent participant registrations for this organization"
                  minWidthClassName="min-w-[540px]"
                  className="rounded-2xl border-[var(--overview-divider)] bg-[var(--overview-card-bg)]"
                />
              )}
            </div>
          </section>
        </ScrollReveal>

        {/* Registration Velocity Analytics */}
        <ScrollReveal>
          <section aria-label="Registration Trend Analytics">
            <RegistrationTrendCard trend={registrationTrend} />
          </section>
        </ScrollReveal>
      </PageContainer>
    </div>
  );
}

export default function DashboardOverviewPage() {
  return (
    <Suspense fallback={<DashboardOverviewLoading />}>
      <LiveDashboardOverview />
    </Suspense>
  );
}
