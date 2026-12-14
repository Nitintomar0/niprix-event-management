import Link from "next/link";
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
  headerAction?: React.ReactNode;
  titleHref?: string;
  registrationOpen?: boolean;
  variant?: "default" | "editorial";
  className?: string;
}

export function EventCard({
  event,
  bannerUrl,
  footer,
  headerAction,
  titleHref,
  registrationOpen,
  variant = "default",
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
  const isEditorial = variant === "editorial";

  return (
    <MotionHoverCard lift={-2} className="h-full">
      <Card
        className={cn(
          isEditorial
            ? "group relative flex h-full flex-col overflow-visible rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] shadow-[0_1px_3px_rgba(36,32,25,0.04)] transition-all duration-200 hover:border-[#C9A66B]/60 hover:shadow-[0_14px_30px_-14px_rgba(36,32,25,0.16)] active:scale-[0.997]"
            : "group flex h-full flex-col overflow-hidden border-[var(--border-subtle)] bg-surface transition-shadow duration-200 hover:border-[var(--border-default)] hover:shadow-[var(--shadow-md)]",
          className
        )}
      >
        {/* Architectural Cover Header */}
        <div
          className={cn(
            "relative text-white",
            isEditorial
              ? "h-36 rounded-t-2xl p-4"
              : "h-28 overflow-hidden p-4",
            !isEditorial && cn("bg-gradient-to-br", COVER_THEME_CLASSES[event.coverTheme])
          )}
          style={
            isEditorial
              ? {
                  background:
                    "linear-gradient(135deg, #11100D 0%, #191611 58%, #261F15 100%)",
                }
              : undefined
          }
        >
          {/* Clipped background media & decorative waves */}
          <div
            className={cn(
              "pointer-events-none absolute inset-0 overflow-hidden",
              isEditorial && "rounded-t-2xl"
            )}
          >
            {bannerUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bannerUrl}
                  alt={`${event.title} banner`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-0",
                    isEditorial
                      ? "bg-gradient-to-t from-[#11100D]/92 via-[#11100D]/42 to-[#11100D]/45"
                      : "bg-gradient-to-t from-navy-950/90 via-navy-950/55 to-navy-950/40"
                  )}
                />
              </>
            ) : isEditorial ? (
              <svg
                aria-hidden="true"
                viewBox="0 0 400 160"
                preserveAspectRatio="none"
                className="h-full w-full opacity-85 transition-transform duration-500 group-hover:scale-[1.03]"
              >
                <defs>
                  <linearGradient
                    id={`editorial-cover-${event.id}`}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="rgba(229, 185, 105, 0.24)" />
                    <stop offset="100%" stopColor="rgba(229, 185, 105, 0.02)" />
                  </linearGradient>
                </defs>
                <circle
                  cx="335"
                  cy="24"
                  r="86"
                  fill={`url(#editorial-cover-${event.id})`}
                />
                <path
                  d="M 40 160 C 145 142, 225 84, 310 42 C 348 24, 378 14, 400 8"
                  fill="none"
                  stroke="rgba(248, 217, 144, 0.28)"
                  strokeWidth="1.2"
                />
                <path
                  d="M 110 160 C 200 144, 270 100, 345 64 C 372 52, 388 45, 400 40"
                  fill="none"
                  stroke="rgba(211, 164, 81, 0.2)"
                  strokeWidth="0.9"
                />
              </svg>
            ) : (
              <svg
                aria-hidden="true"
                className="h-full w-full opacity-20 transition-transform duration-500 group-hover:scale-105"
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
          </div>

          <div className="relative z-20 flex h-full flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              {topLeftBadge ? (
                <span
                  className={cn(
                    "px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] tabular-nums",
                    isEditorial
                      ? "rounded-full border border-white/15 bg-black/45 text-[#FAF6EE] backdrop-blur-md"
                      : "rounded border border-white/15 bg-white/10 text-ivory"
                  )}
                >
                  {topLeftBadge}
                </span>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-1.5">
                <EventStatusBadge status={event.status} />
                {headerAction}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "truncate text-xs font-medium",
                  isEditorial
                    ? "text-[11px] font-semibold uppercase tracking-[0.1em] text-[#F1CB7A]"
                    : "text-ivory/90"
                )}
              >
                {event.category}
              </span>
              {typeof registrationOpen === "boolean" && isEditorial ? (
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm",
                    registrationOpen
                      ? "border-emerald-300/35 bg-emerald-950/60 text-emerald-200"
                      : "border-white/15 bg-black/45 text-[#CFC8BA]"
                  )}
                >
                  {registrationOpen ? "Reg Open" : "Reg Closed"}
                </span>
              ) : typeof event.tracks === "number" ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-ivory/80 tabular-nums">
                  <Layers className="h-3 w-3" />
                  {event.tracks} {event.tracks === 1 ? "Track" : "Tracks"}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Event Details */}
        <div className="flex flex-1 flex-col justify-between p-5">
          <div>
            {titleHref ? (
              <Link
                href={titleHref}
                className="group/title block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D3A451] rounded"
              >
                <h3
                  className={cn(
                    isEditorial
                      ? "line-clamp-2 font-serif text-[1.42rem] leading-[1.15] tracking-[-0.01em] text-[#15181F] transition-colors group-hover/title:text-[#9A6B2C]"
                      : "font-display text-base font-semibold leading-snug tracking-tight text-ink-900"
                  )}
                >
                  {event.title}
                </h3>
              </Link>
            ) : (
              <h3
                className={cn(
                  isEditorial
                    ? "line-clamp-2 font-serif text-[1.42rem] leading-[1.15] tracking-[-0.01em] text-[#15181F]"
                    : "font-display text-base font-semibold leading-snug tracking-tight text-ink-900"
                )}
              >
                {event.title}
              </h3>
            )}

            <div
              className={cn(
                "mt-3 space-y-1.5 text-xs",
                isEditorial
                  ? "text-[var(--overview-text-secondary)]"
                  : "text-[var(--text-secondary)]"
              )}
            >
              <p className="flex items-start gap-2">
                <Calendar
                  className={cn(
                    "mt-0.5 h-3.5 w-3.5 shrink-0",
                    isEditorial ? "text-[#9A7230]" : "text-cobalt-600"
                  )}
                />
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

          <div
            className={cn(
              "mt-5 border-t pt-3.5",
              isEditorial
                ? "border-[rgba(36,32,25,0.08)]"
                : "border-[var(--border-subtle)]"
            )}
          >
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
              <div
                className={cn(
                  "h-1.5 w-full overflow-hidden rounded-full",
                  isEditorial ? "bg-[#EFEAE0]" : "bg-surface-muted"
                )}
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    nearCapacity
                      ? "bg-coral-500"
                      : isEditorial
                        ? "bg-gradient-to-r from-[#C8943B] via-[#E5B967] to-[#F8D990]"
                        : "bg-cobalt-600"
                  )}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            )}
          </div>
          {footer ? (
            <div
              className={cn(
                "mt-3.5 border-t pt-3",
                isEditorial
                  ? "border-[rgba(36,32,25,0.08)]"
                  : "border-[var(--border-subtle)]"
              )}
            >
              {footer}
            </div>
          ) : null}
        </div>
      </Card>
    </MotionHoverCard>
  );
}
