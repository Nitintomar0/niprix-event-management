import Link from "next/link";
import { CalendarDays, Plus, RotateCcw, SearchX } from "lucide-react";

interface EventsEmptyStateProps {
  mode: "no-events" | "no-matches";
  organizationName: string;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

export function EventsEmptyState({
  mode,
  organizationName,
  hasActiveFilters = false,
  onClearFilters,
}: EventsEmptyStateProps) {
  if (mode === "no-matches") {
    return (
      <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-6 py-12 text-center shadow-[0_1px_3px_rgba(36,32,25,0.04)]">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#DFC28C]/55 bg-[#FBF0D9] text-[#8E6524]">
          <SearchX className="h-5 w-5" />
        </span>

        <h2 className="mt-4 font-serif text-[1.6rem] leading-tight text-[#15181F]">
          No events match your search.
        </h2>

        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[var(--overview-text-secondary)]">
          No events in {organizationName} match the active search query or
          filter combination.
        </p>

        {hasActiveFilters && onClearFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] px-4 text-xs font-semibold text-[#1C2028] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#C9A66B]/60 hover:bg-[#F7EAD0]/65 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#9A7230]" />
            <span>Clear Filters</span>
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-6 py-12 text-center shadow-[0_1px_3px_rgba(36,32,25,0.04)] sm:py-16">
      {/* Subtle ivory-champagne editorial waves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1100 260"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient
            id="events-empty-left"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="rgba(247, 234, 208, 0.58)" />
            <stop offset="100%" stopColor="rgba(247, 234, 208, 0.04)" />
          </linearGradient>
          <linearGradient
            id="events-empty-right"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="rgba(229, 185, 105, 0.24)" />
            <stop offset="100%" stopColor="rgba(229, 185, 105, 0.02)" />
          </linearGradient>
        </defs>
        <path
          d="M 0 205 C 165 165, 250 78, 395 110 C 480 128, 540 220, 660 260 L 0 260 Z"
          fill="url(#events-empty-left)"
        />
        <path
          d="M 520 260 C 675 230, 775 105, 935 72 C 1015 56, 1068 30, 1100 10 L 1100 260 Z"
          fill="url(#events-empty-right)"
        />
        <path
          d="M 730 260 C 855 210, 960 120, 1100 78"
          fill="none"
          stroke="rgba(201, 166, 107, 0.25)"
          strokeWidth="1.2"
        />
      </svg>

      <div className="relative z-10 flex max-w-lg flex-col items-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#DFC28C]/55 bg-[#F7EAD0] text-[#8E6524] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
          <CalendarDays className="h-5 w-5" />
        </span>

        <h2 className="mt-4 font-serif text-[1.85rem] leading-[1.12] tracking-[-0.01em] text-[#15181F]">
          Your next great event starts here.
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-[var(--overview-text-secondary)]">
          Create your first event, customize its event page and start managing
          registrations from one place.
        </p>

        <Link
          href="/dashboard/events/new"
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-full border border-[#D4A44D]/75 bg-gradient-to-b from-[#F8DC95] via-[#ECC068] to-[#DBAA4F] px-5 text-xs font-semibold text-[#1B1711] shadow-[0_4px_14px_rgba(213,166,78,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-[1.03] hover:shadow-[0_8px_20px_rgba(213,166,78,0.34)]"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.2]" />
          <span>Create Your First Event</span>
        </Link>

        <div className="mt-8 grid w-full grid-cols-1 gap-2.5 text-left sm:grid-cols-3">
          {[
            {
              step: "01",
              title: "Configure logistics",
              detail: "Schedule, venue mode & capacity",
            },
            {
              step: "02",
              title: "Build experience",
              detail: "Landing page, form & ticket tiers",
            },
            {
              step: "03",
              title: "Publish & track",
              detail: "Share link & manage attendees",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-[rgba(36,32,25,0.08)] bg-[var(--overview-card-secondary)]/85 px-3.5 py-2.5 backdrop-blur-xs"
            >
              <span className="text-[10px] font-semibold tracking-[0.12em] text-[#9A7230]">
                STEP {item.step}
              </span>
              <p className="mt-0.5 text-xs font-semibold text-[#1C2028]">
                {item.title}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--overview-text-secondary)]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
