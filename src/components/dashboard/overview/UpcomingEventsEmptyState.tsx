import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";

interface UpcomingEventsEmptyStateProps {
  totalEvents: number;
}

export function UpcomingEventsEmptyState({
  totalEvents,
}: UpcomingEventsEmptyStateProps) {
  const hasAnyEvents = totalEvents > 0;

  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-6 py-9 text-center shadow-[0_1px_3px_rgba(36,32,25,0.04)] sm:py-10">
      {/* Subtle architectural champagne-ivory waves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1100 220"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="empty-slate-gold-left" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(247, 234, 208, 0.55)" />
            <stop offset="100%" stopColor="rgba(247, 234, 208, 0.04)" />
          </linearGradient>
          <linearGradient id="empty-slate-gold-right" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(229, 185, 105, 0.24)" />
            <stop offset="100%" stopColor="rgba(229, 185, 105, 0.02)" />
          </linearGradient>
        </defs>

        <path
          d="M 0 175 C 145 145, 225 65, 360 95 C 445 114, 510 190, 620 220 L 0 220 Z"
          fill="url(#empty-slate-gold-left)"
        />
        <path
          d="M 520 220 C 660 198, 760 88, 920 62 C 1005 48, 1065 24, 1100 8 L 1100 220 Z"
          fill="url(#empty-slate-gold-right)"
        />
        <path
          d="M 740 220 C 855 182, 955 102, 1100 66"
          fill="none"
          stroke="rgba(201, 166, 107, 0.25)"
          strokeWidth="1.2"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#DFC28C]/55 bg-[#F7EAD0] text-[#8E6524] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
          <CalendarDays className="h-5 w-5" />
        </span>

        <h3 className="mt-4 font-serif text-[1.6rem] leading-tight tracking-[-0.01em] text-[var(--overview-text-primary)]">
          {hasAnyEvents ? "No upcoming events scheduled" : "No events yet"}
        </h3>

        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[var(--overview-text-secondary)]">
          {hasAnyEvents
            ? "All scheduled non-cancelled events for your organization have already ended or moved to past events."
            : "Create your first event to start building its registration page, ticket categories, and attendee roster."}
        </p>

        {!hasAnyEvents && (
          <Link
            href="/dashboard/events/new"
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D4A44D]/65 bg-[#FBF0D9] px-4 text-xs font-semibold text-[#5E4216] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#F7E5BF]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Event</span>
          </Link>
        )}
      </div>
    </div>
  );
}
