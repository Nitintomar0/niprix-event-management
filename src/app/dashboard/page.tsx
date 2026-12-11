import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  Globe,
  History,
  Inbox,
  MapPin,
  Plus,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { SectionHeading } from "@/components/common/SectionHeading";
import { EmptyState } from "@/components/common/EmptyState";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { EventCard } from "@/components/dashboard/EventCard";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/DataTable";
import { RegistrationActivityCard } from "@/components/dashboard/RegistrationActivityCard";
import { RegistrationTrendCard } from "@/components/dashboard/RegistrationTrendCard";
import { DashboardOverviewError } from "@/components/dashboard/DashboardOverviewError";
import { StaggerGroup } from "@/components/animations/StaggerGroup";
import { ScrollReveal } from "@/components/animations/ScrollReveal";
import { getDashboardOverviewData } from "@/lib/dashboard/overview";
import DashboardOverviewLoading from "@/app/dashboard/loading";
import type {
  DashboardMetric,
  LiveRecentRegistration,
} from "@/types/dashboard";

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
        className="line-clamp-1 max-w-[190px] text-xs font-medium text-[var(--text-secondary)] hover:text-cobalt-700 transition-colors"
      >
        {row.eventName}
      </Link>
    ),
  },
  {
    key: "ticket",
    header: "Ticket",
    render: (row) => (
      <span className="text-xs font-medium text-ink-900 whitespace-nowrap">
        {row.ticketCategoryName}
      </span>
    ),
  },
  {
    key: "date",
    header: "Registered",
    render: (row) => (
      <span className="text-xs text-[var(--text-muted)] tabular-nums whitespace-nowrap">
        {row.registeredAtLabel}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    render: (row) => (
      <EventStatusBadge kind="registration" status={row.status} />
    ),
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
      <PageContainer className="py-10">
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

  const metrics: DashboardMetric[] = [
    {
      id: "total-events",
      label: "Total Events",
      value: counts.totalEvents.toLocaleString(),
      helper: "Draft, published & cancelled",
      signal: "navy",
    },
    {
      id: "active-events",
      label: "Active Events",
      value: counts.activeEvents.toLocaleString(),
      helper: "Published & running or ahead",
      signal: "blue",
    },
    {
      id: "total-registrations",
      label: "Total Registrations",
      value: counts.totalRegistrations.toLocaleString(),
      helper: "Excludes cancelled registrations",
      signal: "blue",
    },
    {
      id: "upcoming-events",
      label: "Upcoming Events",
      value: counts.upcomingEvents.toLocaleString(),
      helper: "Scheduled ahead · Excludes cancelled",
      signal: "orange",
    },
  ];

  const spotlightCapacity = spotlightEvent?.capacity ?? null;
  const spotlightHasValidCapacity =
    typeof spotlightCapacity === "number" && spotlightCapacity > 0;
  const spotlightPct =
    spotlightEvent && spotlightHasValidCapacity
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              (spotlightEvent.registrations / spotlightCapacity) * 100
            )
          )
        )
      : 0;

  const spotlightRemaining =
    spotlightEvent && spotlightCapacity !== null
      ? Math.max(0, spotlightCapacity - spotlightEvent.registrations)
      : null;

  return (
    <PageContainer className="space-y-8">
      {/* Welcome Header */}
      <PageHeading
        animateTitle
        eyebrow="Organizer Overview"
        meta={
          <Badge variant="muted" className="text-[11px] tabular-nums">
            {currentDateLabel}
          </Badge>
        }
        title={`Welcome back, ${organization.organizationName}`}
        description={`Monitor live event programs, registration pipelines, and attendee confirmations for ${organization.organizationName}.`}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/participants">
                <Users className="h-3.5 w-3.5" />
                View Participants
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/events">
                <CalendarDays className="h-3.5 w-3.5" />
                Events
              </Link>
            </Button>
            <Button variant="primary" size="sm" asChild>
              <Link href="/dashboard/events/new">
                <Plus className="h-3.5 w-3.5" />
                Create Event
              </Link>
            </Button>
          </>
        }
      />

      {/* Asymmetric Executive Strip: 2x2 Metrics + Next Upcoming Event Spotlight */}
      <section
        aria-label="Workspace metrics and next upcoming event"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        <StaggerGroup
          stagger={0.05}
          yOffset={16}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-8"
        >
          {metrics.map((metric) => (
            <div key={metric.id} data-stagger-item>
              <MetricCard metric={metric} />
            </div>
          ))}
        </StaggerGroup>

        <div className="xl:col-span-4">
          {spotlightEvent ? (
            <div
              className="relative flex h-full flex-col justify-between overflow-hidden rounded-xl border border-ink-900/20 p-6 text-white shadow-[var(--shadow-md)]"
              style={{ backgroundImage: "var(--gradient-navy-panel)" }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1"
                style={{ backgroundImage: "var(--gradient-accent-bar)" }}
              />

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ivory/75">
                    Next Upcoming · {spotlightEvent.category}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-ivory tabular-nums">
                    <span className="h-1.5 w-1.5 rounded-full bg-coral-500" />
                    {spotlightRemaining !== null
                      ? `${spotlightRemaining.toLocaleString()} seats left`
                      : "Unlimited capacity"}
                  </span>
                </div>

                <div className="mt-4 flex items-start justify-between gap-2">
                  <h2 className="font-display text-xl font-semibold tracking-tight text-white">
                    {spotlightEvent.title}
                  </h2>
                  <EventStatusBadge status={spotlightEvent.status} />
                </div>

                <div className="mt-2.5 space-y-1.5 text-xs text-ivory/80">
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-cobalt-200" />
                    <span>
                      {spotlightEvent.dateLabel} · {spotlightEvent.timeLabel}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    {spotlightEvent.modeLabel === "Online" ? (
                      <Globe className="h-3.5 w-3.5 shrink-0 text-coral-500" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-coral-500" />
                    )}
                    <span className="truncate">{spotlightEvent.venue}</span>
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-3 border-t border-white/12 pt-4">
                {spotlightHasValidCapacity && spotlightCapacity !== null ? (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-ivory/75">Seat Utilization</span>
                      <span className="font-semibold text-white tabular-nums">
                        {spotlightEvent.registrations.toLocaleString()} /{" "}
                        {spotlightCapacity.toLocaleString()} ({spotlightPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-coral-500"
                        style={{ width: `${spotlightPct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ivory/75">Registrations</span>
                    <span className="font-semibold text-white tabular-nums">
                      {spotlightEvent.registrations.toLocaleString()}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-ivory/70">
                    {spotlightEvent.modeLabel}
                  </span>
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/dashboard/events/${spotlightEvent.id}/participants`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-white hover:text-cobalt-200"
                    >
                      Participants
                    </Link>
                    <Link
                      href="/dashboard/events"
                      className="inline-flex items-center gap-1 text-xs font-medium text-cobalt-200 hover:text-white"
                    >
                      Open Events
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="relative flex h-full flex-col justify-between overflow-hidden rounded-xl border border-ink-900/20 p-6 text-white shadow-[var(--shadow-md)]"
              style={{ backgroundImage: "var(--gradient-navy-panel)" }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1"
                style={{ backgroundImage: "var(--gradient-accent-bar)" }}
              />
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ivory/75">
                  Next Event Spotlight
                </span>
                <h2 className="mt-3 font-display text-lg font-semibold tracking-tight text-white">
                  No upcoming events yet
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-ivory/75">
                  Schedule your next summit, workshop, or conference to track
                  live seat capacity and registration velocity here.
                </p>
              </div>
              <div className="mt-6 border-t border-white/12 pt-4">
                <Link
                  href="/dashboard/events/new"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-cobalt-200 hover:text-white"
                >
                  Create draft event
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Upcoming Events */}
      <section aria-label="Upcoming events" className="space-y-4">
        <SectionHeading
          eyebrow="Program Slate"
          title="Upcoming Events"
          description="Your organization's next scheduled draft and published programs."
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/events">
                All events
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          }
        />

        {upcomingEvents.length > 0 ? (
          <StaggerGroup
            stagger={0.07}
            yOffset={18}
            className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
          >
            {upcomingEvents.map((eventItem) => (
              <div key={eventItem.id} data-stagger-item>
                <EventCard
                  event={eventItem}
                  footer={
                    <div className="flex items-center justify-between text-xs">
                      <Link
                        href={`/dashboard/events/${eventItem.id}/participants`}
                        className="font-medium text-cobalt-700 hover:text-navy-900 transition-colors"
                      >
                        Participants &amp; Analytics →
                      </Link>
                      <Link
                        href={`/dashboard/events/${eventItem.id}/edit`}
                        className="text-[var(--text-muted)] hover:text-ink-900 transition-colors"
                      >
                        Edit
                      </Link>
                    </div>
                  }
                />
              </div>
            ))}
          </StaggerGroup>
        ) : (
          <EmptyState
            icon={CalendarDays}
            title={
              counts.totalEvents === 0
                ? "No events yet"
                : "No upcoming events scheduled"
            }
            description={
              counts.totalEvents === 0
                ? "Start organizing by creating your first event in the Events workspace."
                : "All scheduled non-cancelled events for your organization have already started or ended."
            }
            actionLabel={
              counts.totalEvents === 0
                ? "Create Draft Event"
                : "Go to Events Workspace"
            }
            actionHref={
              counts.totalEvents === 0
                ? "/dashboard/events/new"
                : "/dashboard/events"
            }
          />
        )}
      </section>

      {/* Past Events */}
      <section aria-label="Past events" className="space-y-4">
        <SectionHeading
          eyebrow="Completed Archive"
          title="Past Events"
          description="Recently concluded programs and final seat utilization."
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/events">
                View archive
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          }
        />

        {pastEvents.length > 0 ? (
          <StaggerGroup
            stagger={0.07}
            yOffset={18}
            className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
          >
            {pastEvents.map((eventItem) => (
              <div key={eventItem.id} data-stagger-item>
                <EventCard
                  event={eventItem}
                  footer={
                    <div className="flex items-center justify-between text-xs">
                      <Link
                        href={`/dashboard/events/${eventItem.id}/participants`}
                        className="font-medium text-cobalt-700 hover:text-navy-900 transition-colors"
                      >
                        Participants &amp; Analytics →
                      </Link>
                      <Link
                        href={`/dashboard/events/${eventItem.id}/edit`}
                        className="text-[var(--text-muted)] hover:text-ink-900 transition-colors"
                      >
                        Summary
                      </Link>
                    </div>
                  }
                />
              </div>
            ))}
          </StaggerGroup>
        ) : (
          <EmptyState
            icon={History}
            title="No past events yet"
            description="Concluded events for your organization will appear here once their scheduled end date passes."
          />
        )}
      </section>

      {/* Registration Status Breakdown + Recent Registrations */}
      <section
        aria-label="Registration status breakdown and recent attendees"
        className="grid grid-cols-1 gap-6 xl:grid-cols-12"
      >
        <ScrollReveal direction="up" distance={18} className="xl:col-span-5">
          <RegistrationActivityCard breakdown={statusBreakdown} />
        </ScrollReveal>

        <ScrollReveal
          direction="up"
          distance={18}
          delay={0.06}
          className="flex flex-col space-y-4 xl:col-span-7"
        >
          <SectionHeading
            title="Recent Registrations"
            description="Latest participant submissions across your organization's events."
            action={
              <Button variant="ghost" size="sm" asChild>
                <Link href="/dashboard/participants">
                  Full roster
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            }
          />

          <DataTable
            columns={RECENT_REGISTRATION_COLUMNS}
            data={recentRegistrations}
            rowKey={(row) => row.id}
            caption="Recent participant registrations"
            minWidthClassName="min-w-[580px]"
            emptyState={
              <EmptyState
                icon={Inbox}
                title="No registrations yet"
                description="Visitor registrations will appear here as soon as attendees register for your published events."
                actionLabel="Open Events Workspace"
                actionHref="/dashboard/events"
              />
            }
          />
        </ScrollReveal>
      </section>

      {/* Registration Velocity Analytics Chart (14-Day PostgreSQL Series) */}
      <section aria-label="Registration velocity analytics">
        <ScrollReveal direction="up" distance={18}>
          <RegistrationTrendCard trend={registrationTrend} />
        </ScrollReveal>
      </section>
    </PageContainer>
  );
}

export default function DashboardOverviewPage() {
  return (
    <Suspense fallback={<DashboardOverviewLoading />}>
      <LiveDashboardOverview />
    </Suspense>
  );
}
