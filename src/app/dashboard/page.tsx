import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { SectionHeading } from "@/components/common/SectionHeading";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { EventCard } from "@/components/dashboard/EventCard";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { DataTable, type DataTableColumn } from "@/components/dashboard/DataTable";
import { RegistrationActivityCard } from "@/components/dashboard/RegistrationActivityCard";
import { StaggerGroup } from "@/components/animations/StaggerGroup";
import { ScrollReveal } from "@/components/animations/ScrollReveal";
import {
  DEMO_EVENTS,
  DEMO_PARTICIPANTS,
  ORGANIZER_USER,
  OVERVIEW_METRICS,
} from "@/constants/dashboard";
import type { ParticipantRecord } from "@/types/dashboard";

const RECENT_REGISTRATIONS = DEMO_PARTICIPANTS.slice(0, 6);
const UPCOMING_FEATURED = DEMO_EVENTS.filter(
  (event) => event.timeframe === "upcoming"
).slice(0, 3);
const SPOTLIGHT_EVENT = DEMO_EVENTS[0];

const RECENT_REGISTRATION_COLUMNS: DataTableColumn<ParticipantRecord>[] = [
  {
    key: "participant",
    header: "Participant",
    render: (row) => (
      <div>
        <p className="font-medium text-ink-900">{row.name}</p>
        <p className="text-xs text-[var(--text-muted)]">{row.company}</p>
      </div>
    ),
  },
  {
    key: "event",
    header: "Event",
    render: (row) => (
      <span className="line-clamp-1 max-w-[190px] text-xs font-medium text-[var(--text-secondary)]">
        {row.eventTitle}
      </span>
    ),
  },
  {
    key: "ticket",
    header: "Ticket",
    render: (row) => (
      <span className="text-xs font-medium text-ink-900 whitespace-nowrap">
        {row.ticketCategory}
      </span>
    ),
  },
  {
    key: "date",
    header: "Registered",
    render: (row) => (
      <span className="text-xs text-[var(--text-muted)] tabular-nums whitespace-nowrap">
        {row.registeredAt}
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

export default function DashboardOverviewPage() {
  const spotlightPct = SPOTLIGHT_EVENT
    ? Math.round((SPOTLIGHT_EVENT.registrations / SPOTLIGHT_EVENT.capacity) * 100)
    : 0;
  const spotlightRemaining = SPOTLIGHT_EVENT
    ? SPOTLIGHT_EVENT.capacity - SPOTLIGHT_EVENT.registrations
    : 0;

  return (
    <PageContainer className="space-y-8">
      {/* Welcome Header */}
      <PageHeading
        animateTitle
        eyebrow="Organizer Overview"
        meta={
          <Badge variant="muted" className="text-[11px] tabular-nums">
            Wednesday, Dec 9, 2026
          </Badge>
        }
        title={`Welcome back, ${ORGANIZER_USER.name.split(" ")[0]}`}
        description="Monitor active registration pipelines, upcoming multi-track programs, and recent attendee confirmations across Northstar Forum Group."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/participants">
                <Users className="h-3.5 w-3.5" />
                View Participants
              </Link>
            </Button>
            <Button variant="primary" size="sm" asChild>
              <Link href="/dashboard/events">
                <CalendarDays className="h-3.5 w-3.5" />
                Browse Events
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </>
        }
      />

      {/* Asymmetric Executive Strip: 2x2 Metrics + Next Program Spotlight */}
      <section
        aria-label="Workspace metrics and next program"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        <StaggerGroup
          stagger={0.05}
          yOffset={16}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-8"
        >
          {OVERVIEW_METRICS.map((metric) => (
            <div key={metric.id} data-stagger-item>
              <MetricCard metric={metric} />
            </div>
          ))}
        </StaggerGroup>

        {SPOTLIGHT_EVENT && (
          <div className="xl:col-span-4">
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
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ivory/75">
                    Next Door Opening · 5 Days
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-ivory">
                    <span className="h-1.5 w-1.5 rounded-full bg-coral-500" />
                    {spotlightRemaining} seats left
                  </span>
                </div>

                <h2 className="mt-4 font-display text-xl font-semibold tracking-tight text-white">
                  {SPOTLIGHT_EVENT.title}
                </h2>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ivory/75">
                  <MapPin className="h-3.5 w-3.5 text-coral-500" />
                  {SPOTLIGHT_EVENT.venue} · {SPOTLIGHT_EVENT.city}
                </p>
              </div>

              <div className="mt-6 space-y-3 border-t border-white/12 pt-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-ivory/75">Seat Utilization</span>
                    <span className="font-semibold text-white tabular-nums">
                      {SPOTLIGHT_EVENT.registrations.toLocaleString()} /{" "}
                      {SPOTLIGHT_EVENT.capacity.toLocaleString()} ({spotlightPct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-coral-500"
                      style={{ width: `${spotlightPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-ivory/70 tabular-nums">
                    {SPOTLIGHT_EVENT.dateLabel}
                  </span>
                  <Link
                    href="/dashboard/events"
                    className="inline-flex items-center gap-1 text-xs font-medium text-cobalt-200 hover:text-white"
                  >
                    Inspect slate
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Upcoming Events */}
      <section aria-label="Upcoming events" className="space-y-4">
        <SectionHeading
          eyebrow="Program Slate"
          title="Upcoming Events"
          description="Flagship summits and workshops currently open or preparing for check-in."
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/events">
                All events
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          }
        />

        <StaggerGroup
          stagger={0.07}
          yOffset={18}
          className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
        >
          {UPCOMING_FEATURED.map((eventItem) => (
            <div key={eventItem.id} data-stagger-item>
              <EventCard event={eventItem} />
            </div>
          ))}
        </StaggerGroup>
      </section>

      {/* Activity Visualization + Recent Registrations */}
      <section
        aria-label="Registration activity and recent attendees"
        className="grid grid-cols-1 gap-6 xl:grid-cols-12"
      >
        <ScrollReveal direction="up" distance={18} className="xl:col-span-5">
          <RegistrationActivityCard />
        </ScrollReveal>

        <ScrollReveal
          direction="up"
          distance={18}
          delay={0.06}
          className="flex flex-col space-y-4 xl:col-span-7"
        >
          <SectionHeading
            title="Recent Registrations"
            description="Latest delegate confirmations and pass allocations."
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
            data={RECENT_REGISTRATIONS}
            rowKey={(row) => row.id}
            caption="Recent participant registrations"
            minWidthClassName="min-w-[580px]"
          />
        </ScrollReveal>
      </section>
    </PageContainer>
  );
}
