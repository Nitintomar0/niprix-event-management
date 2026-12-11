import { Calendar, Globe, Layers, MapPin, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { MotionHoverCard } from "@/components/animations/MotionPrimitives";
import { cn } from "@/lib/utils";
import type {
  DashboardEventCardModel,
  EventCoverTheme,
} from "@/types/dashboard";

const COVER_THEME_CLASSES: Record<EventCoverTheme, string> = {
  navy: "from-[#172338] via-[#1f304d] to-[#2b3f66]",
  cobalt: "from-[#1c2a48] via-[#465bc5]/90 to-[#1a2845]",
  slate: "from-[#222f47] via-[#344361] to-[#172338]",
  amber: "from-[#1a2740] via-[#2c3c5c] to-[#5e3b2d]",
};

interface EventCardProps {
  event: DashboardEventCardModel;
  bannerUrl?: string | null;
  footer?: React.ReactNode;
  className?: string;
}

export function EventCard({
  event,
  bannerUrl,
  footer,
  className,
}: EventCardProps) {
  const capacity = event.capacity;
  const hasCapacity = typeof capacity === "number";
  const rawPct =
    hasCapacity && capacity > 0
      ? Math.round((event.registrations / capacity) * 100)
      : 0;
  const fillPercent = Math.max(0, Math.min(100, rawPct));
  const nearCapacity =
    hasCapacity &&
    fillPercent >= 90 &&
    event.status !== "completed" &&
    event.timeframe !== "past";
  const remainingSeats = hasCapacity
    ? typeof event.remainingSeats === "number"
      ? Math.max(0, event.remainingSeats)
      : Math.max(0, capacity - event.registrations)
    : undefined;
  const topLeftBadge = event.code || event.modeLabel;
  const locationLine = event.city
    ? `${event.venue}, ${event.city}`
    : event.venue;
  const isOnline = event.modeLabel === "Online";

  return (
    <MotionHoverCard lift={-2} className="h-full">
      <Card
        className={cn(
          "group flex h-full flex-col overflow-hidden border-[var(--border-subtle)] bg-surface transition-shadow duration-200 hover:border-[var(--border-default)] hover:shadow-[var(--shadow-md)]",
          className
        )}
      >
        {/* Architectural Cover Header */}
        <div
          className={cn(
            "relative h-28 overflow-hidden bg-gradient-to-br p-4 text-white",
            COVER_THEME_CLASSES[event.coverTheme]
          )}
        >
          {bannerUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bannerUrl}
                alt={`${event.title} banner`}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/55 to-navy-950/40"
              />
            </>
          ) : (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-20 transition-transform duration-500 group-hover:scale-105"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <pattern
                  id={`grid-${event.id}`}
                  width="28"
                  height="28"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 28 0 L 0 0 0 28"
                    fill="none"
                    stroke="#CFD7F2"
                    strokeWidth="0.6"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#grid-${event.id})`} />
            </svg>
          )}

          <div className="relative z-10 flex h-full flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              {topLeftBadge ? (
                <span className="rounded border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ivory tabular-nums">
                  {topLeftBadge}
                </span>
              ) : (
                <span />
              )}
              <EventStatusBadge status={event.status} />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-medium text-ivory/90">
                {event.category}
              </span>
              {typeof event.tracks === "number" && (
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-ivory/80 tabular-nums">
                  <Layers className="h-3 w-3" />
                  {event.tracks} {event.tracks === 1 ? "Track" : "Tracks"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Event Details */}
        <div className="flex flex-1 flex-col justify-between p-5">
          <div>
            <h3 className="font-display text-base font-semibold leading-snug tracking-tight text-ink-900">
              {event.title}
            </h3>

            <div className="mt-3 space-y-1.5 text-xs text-[var(--text-secondary)]">
              <p className="flex items-start gap-2">
                <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cobalt-600" />
                <span>
                  {event.dateLabel} ·{" "}
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {event.timeLabel}
                  </span>
                </span>
              </p>
              <p className="flex items-center gap-2">
                {isOnline ? (
                  <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                )}
                <span className="truncate">{locationLine}</span>
              </p>
            </div>
          </div>

          <div className="mt-5 border-t border-[var(--border-subtle)] pt-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <Users className="h-3.5 w-3.5" />
                {event.timeframe === "upcoming"
                  ? hasCapacity
                    ? `${(remainingSeats ?? 0).toLocaleString()} seats left`
                    : "Unlimited capacity"
                  : "Total registrations"}
              </span>
              {hasCapacity ? (
                <span className="font-semibold text-ink-900 tabular-nums">
                  {event.registrations.toLocaleString()} /{" "}
                  {capacity.toLocaleString()}{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    ({fillPercent}%)
                  </span>
                </span>
              ) : (
                <span className="font-semibold text-ink-900 tabular-nums">
                  {event.registrations.toLocaleString()}{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    registered
                  </span>
                </span>
              )}
            </div>
            {hasCapacity && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    nearCapacity ? "bg-coral-500" : "bg-cobalt-600"
                  )}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            )}
          </div>
          {footer ? (
            <div className="mt-3.5 border-t border-[var(--border-subtle)] pt-3">
              {footer}
            </div>
          ) : null}
        </div>
      </Card>
    </MotionHoverCard>
  );
}
