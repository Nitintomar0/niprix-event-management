import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EventCard } from "@/components/dashboard/EventCard";
import { UpcomingEventsEmptyState } from "@/components/dashboard/overview/UpcomingEventsEmptyState";
import type { DashboardEventCardModel } from "@/types/dashboard";

interface UpcomingEventsSectionProps {
  upcomingEvents: DashboardEventCardModel[];
  totalEvents: number;
}

export function UpcomingEventsSection({
  upcomingEvents,
  totalEvents,
}: UpcomingEventsSectionProps) {
  return (
    <section aria-labelledby="upcoming-events-heading" className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#9A7230]">
            Program Slate
          </p>
          <h2
            id="upcoming-events-heading"
            className="mt-0.5 font-serif text-[1.75rem] leading-[1.12] tracking-[-0.01em] text-[var(--overview-text-primary)]"
          >
            Upcoming Events
          </h2>
          <p className="mt-1 text-sm text-[var(--overview-text-secondary)]">
            Your organization&apos;s next scheduled draft and published programs.
          </p>
        </div>

        <Link
          href="/dashboard/events"
          className="group inline-flex items-center gap-1.5 self-start text-xs font-semibold text-[var(--overview-text-primary)] transition-colors hover:text-[#9A7230] sm:self-end"
        >
          <span>All events</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      </div>

      {upcomingEvents.length === 0 ? (
        <UpcomingEventsEmptyState totalEvents={totalEvents} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {upcomingEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              footer={
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <Link
                    href={`/dashboard/events/${event.id}/participants`}
                    className="font-medium text-[var(--text-secondary)] hover:text-ink-900"
                  >
                    Participants
                  </Link>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href={`/dashboard/events/${event.id}/page-builder`}
                      className="font-medium text-cobalt-700 hover:underline"
                    >
                      Builder
                    </Link>
                    <Link
                      href={`/dashboard/events/${event.id}/tickets`}
                      className="font-medium text-cobalt-700 hover:underline"
                    >
                      Tickets
                    </Link>
                    <Link
                      href={`/dashboard/events/${event.id}/edit`}
                      className="font-semibold text-ink-900 hover:underline"
                    >
                      Edit →
                    </Link>
                  </div>
                </div>
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
