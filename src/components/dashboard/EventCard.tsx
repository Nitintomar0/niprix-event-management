import { Calendar, Layers, MapPin, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { MotionHoverCard } from "@/components/animations/MotionPrimitives";
import { cn } from "@/lib/utils";
import type { EventCoverTheme, NiprixEvent } from "@/types/dashboard";

const COVER_THEME_CLASSES: Record<EventCoverTheme, string> = {
  navy: "from-[#172338] via-[#1f304d] to-[#2b3f66]",
  cobalt: "from-[#1c2a48] via-[#465bc5]/90 to-[#1a2845]",
  slate: "from-[#222f47] via-[#344361] to-[#172338]",
  amber: "from-[#1a2740] via-[#2c3c5c] to-[#5e3b2d]",
};

interface EventCardProps {
  event: NiprixEvent;
  className?: string;
}

export function EventCard({ event, className }: EventCardProps) {
  const fillPercent = Math.min(
    100,
    Math.round((event.registrations / event.capacity) * 100)
  );
  const nearCapacity = fillPercent >= 90 && event.status !== "completed";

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

          <div className="relative z-10 flex h-full flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ivory tabular-nums">
                {event.code}
              </span>
              <EventStatusBadge status={event.status} />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ivory/90">
                {event.category}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ivory/80 tabular-nums">
                <Layers className="h-3 w-3" />
                {event.tracks} {event.tracks === 1 ? "Track" : "Tracks"}
              </span>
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
              <p className="flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-cobalt-600" />
                <span>
                  {event.dateLabel} ·{" "}
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {event.timeLabel}
                  </span>
                </span>
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate">
                  {event.venue}, {event.city}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-5 border-t border-[var(--border-subtle)] pt-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <Users className="h-3.5 w-3.5" />
                Registrations
              </span>
              <span className="font-semibold text-ink-900 tabular-nums">
                {event.registrations.toLocaleString()} /{" "}
                {event.capacity.toLocaleString()}{" "}
                <span className="font-normal text-[var(--text-muted)]">
                  ({fillPercent}%)
                </span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  nearCapacity ? "bg-coral-500" : "bg-cobalt-600"
                )}
                style={{ width: `${fillPercent}%` }}
              />
            </div>
          </div>
        </div>
      </Card>
    </MotionHoverCard>
  );
}
