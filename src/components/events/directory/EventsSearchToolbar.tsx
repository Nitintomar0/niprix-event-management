"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  ChevronDown,
  LayoutGrid,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table2,
  X,
} from "lucide-react";
import type {
  DirectoryStatusFilter,
  DirectoryTimeframeFilter,
} from "@/lib/events/directory-params";
import { MOTION_VARIANTS } from "@/lib/motion";
import { cn } from "@/lib/utils";

const STATUS_FILTER_OPTIONS: Array<{
  label: string;
  value: DirectoryStatusFilter;
}> = [
  { label: "All Statuses", value: "all" },
  { label: "Published", value: "published" },
  { label: "Draft", value: "draft" },
  { label: "Cancelled", value: "cancelled" },
];

const TIMEFRAME_TABS: Array<{
  label: string;
  value: DirectoryTimeframeFilter;
}> = [
  { label: "All Events", value: "all" },
  { label: "Upcoming", value: "upcoming" },
  { label: "Past", value: "past" },
];

interface EventsSearchToolbarProps {
  searchInput: string;
  initialSearch: string;
  initialStatus: DirectoryStatusFilter;
  initialTimeframe: DirectoryTimeframeFilter;
  viewMode: "grid" | "table";
  isPending: boolean;
  hasActiveFilters: boolean;
  filteredTotalCount: number;
  totalOrgEvents: number;
  rangeStart: number;
  rangeEnd: number;
  currentPage: number;
  totalPages: number;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onStatusChange: (status: DirectoryStatusFilter) => void;
  onTimeframeChange: (timeframe: DirectoryTimeframeFilter) => void;
  onViewModeChange: (mode: "grid" | "table") => void;
  onResetFilters: () => void;
}

export function EventsSearchToolbar({
  searchInput,
  initialSearch,
  initialStatus,
  initialTimeframe,
  viewMode,
  isPending,
  hasActiveFilters,
  filteredTotalCount,
  totalOrgEvents,
  rangeStart,
  rangeEnd,
  currentPage,
  totalPages,
  onSearchChange,
  onSearchSubmit,
  onStatusChange,
  onTimeframeChange,
  onViewModeChange,
  onResetFilters,
}: EventsSearchToolbarProps) {
  const shouldReduceMotion = useReducedMotion();
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);

  const selectedStatusLabel =
    STATUS_FILTER_OPTIONS.find((opt) => opt.value === initialStatus)?.label ??
    "All Statuses";

  const activeMobileFilterCount =
    (initialStatus !== "all" ? 1 : 0) + (initialTimeframe !== "all" ? 1 : 0);

  useEffect(() => {
    if (!statusMenuOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        statusMenuRef.current &&
        !statusMenuRef.current.contains(e.target as Node)
      ) {
        setStatusMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setStatusMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [statusMenuOpen]);

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] p-3.5 shadow-[0_1px_3px_rgba(36,32,25,0.04)] sm:p-4">
      {/* Main Toolbar Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          {/* Search Bar */}
          <form onSubmit={onSearchSubmit} className="relative w-full sm:max-w-sm">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--overview-text-secondary)]"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by title, category, slug, or venue..."
              aria-label="Search organization events"
              className="h-10 w-full rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)]/85 pl-10 pr-10 text-xs font-medium text-[var(--overview-text-primary)] placeholder:text-[var(--text-muted)] transition-all duration-150 focus:border-[#C99A45]/75 focus:bg-[var(--overview-card-bg)] focus:outline-none focus:ring-2 focus:ring-[#D3A451]/20 [&::-webkit-search-cancel-button]:hidden"
            />
            {isPending ? (
              <Loader2
                aria-hidden="true"
                className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#9A7230]"
              />
            ) : searchInput.length > 0 ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[#EFE9DC] hover:text-[#1C2028] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </form>

          {/* Desktop/Tablet Liquid Glass Status Dropdown */}
          <div ref={statusMenuRef} className="relative hidden sm:block sm:w-44">
            <button
              type="button"
              onClick={() => setStatusMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={statusMenuOpen}
              aria-label={`Status filter: ${selectedStatusLabel}`}
              className={cn(
                "flex h-10 w-full items-center justify-between gap-2 rounded-full border bg-[var(--overview-card-bg)] px-3.5 text-left text-xs shadow-[0_1px_2px_rgba(36,32,25,0.04)] transition-all duration-150 hover:border-[#C9A66B]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D3A451] cursor-pointer",
                initialStatus !== "all" || statusMenuOpen
                  ? "border-[#C99A45]/75 ring-1 ring-[#D3A451]/20"
                  : "border-[var(--overview-divider)]"
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <span className="shrink-0 text-[var(--overview-text-secondary)]">
                  Status:
                </span>
                <span className="truncate font-semibold text-[#15181F]">
                  {selectedStatusLabel}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-150",
                  statusMenuOpen && "rotate-180"
                )}
              />
            </button>

            <AnimatePresence>
              {statusMenuOpen && (
                <motion.div
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  variants={MOTION_VARIANTS.dropdown}
                  role="listbox"
                  aria-label="Filter by publication status"
                  className="absolute left-0 z-40 mt-2 w-48 origin-top-left overflow-hidden rounded-2xl border border-[rgba(255,231,191,0.20)] bg-[rgba(20,19,15,0.95)] p-1.5 text-[#F8F5EE] shadow-[0_22px_44px_-14px_rgba(8,7,5,0.75)] backdrop-blur-xl"
                >
                  {STATUS_FILTER_OPTIONS.map((option) => {
                    const selected = option.value === initialStatus;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          onStatusChange(option.value);
                          setStatusMenuOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                          selected
                            ? "bg-[rgba(211,164,81,0.18)] text-[#F8D990]"
                            : "text-[#E5DFD3] hover:bg-white/10"
                        )}
                      >
                        <span>{option.label}</span>
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Mobile Compact Filter Trigger (< sm) */}
          <div className="flex items-center justify-between gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] px-3.5 text-xs font-semibold text-[#15181F] transition-colors hover:border-[#C9A66B]/60 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#9A7230]" />
              <span>Filters</span>
              {activeMobileFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#191814] px-1 text-[10px] font-semibold text-[#F8D990]">
                  {activeMobileFilterCount}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--overview-divider)] px-3 text-xs font-medium text-[#9A6B2C] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Desktop/Tablet Timeframe Pill Tabs + Grid/List Toggle */}
        <div className="hidden items-center justify-between gap-2.5 sm:flex sm:justify-end">
          {/* Timeframe Liquid Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Filter events by timeframe"
            className="relative inline-flex items-center rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] p-1"
          >
            {TIMEFRAME_TABS.map((tab) => {
              const active = initialTimeframe === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onTimeframeChange(tab.value)}
                  className={cn(
                    "relative z-10 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    active
                      ? "text-[#F8D990]"
                      : "text-[var(--overview-text-secondary)] hover:text-[#15181F]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={
                        shouldReduceMotion ? undefined : "events-timeframe-pill"
                      }
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 rounded-full bg-[#191814] shadow-[0_2px_8px_rgba(17,17,15,0.28)]"
                    />
                  )}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Grid / List View Toggle */}
          <div
            role="group"
            aria-label="Display layout"
            className="relative inline-flex items-center rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] p-1"
          >
            {[
              { id: "grid" as const, label: "Grid view", icon: LayoutGrid },
              { id: "table" as const, label: "List view", icon: Table2 },
            ].map((mode) => {
              const Icon = mode.icon;
              const active = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onViewModeChange(mode.id)}
                  aria-label={mode.label}
                  aria-pressed={active}
                  title={mode.label}
                  className={cn(
                    "relative z-10 inline-flex h-7 w-8 items-center justify-center rounded-full transition-colors cursor-pointer",
                    active
                      ? "text-[#F8D990]"
                      : "text-[var(--text-muted)] hover:text-[#15181F]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={
                        shouldReduceMotion ? undefined : "events-view-pill"
                      }
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 rounded-full bg-[#191814] shadow-[0_2px_6px_rgba(17,17,15,0.25)]"
                    />
                  )}
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Collapsible Mobile Filter Drawer */}
      <AnimatePresence initial={false}>
        {mobileFiltersOpen && (
          <motion.div
            initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[rgba(36,32,25,0.08)] pt-3 sm:hidden"
          >
            <div className="space-y-3">
              <div>
                <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#9A7230]">
                  Publication Status
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_FILTER_OPTIONS.map((option) => {
                    const selected = initialStatus === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => onStatusChange(option.value)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                          selected
                            ? "border-[#191814] bg-[#191814] text-[#F8D990]"
                            : "border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] text-[var(--overview-text-secondary)]"
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#9A7230]">
                  Timeframe
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {TIMEFRAME_TABS.map((tab) => {
                    const selected = initialTimeframe === tab.value;
                    return (
                      <button
                        key={tab.value}
                        type="button"
                        onClick={() => onTimeframeChange(tab.value)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                          selected
                            ? "border-[#191814] bg-[#191814] text-[#F8D990]"
                            : "border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] text-[var(--overview-text-secondary)]"
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Filter Chips + Exact Matching Count Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(36,32,25,0.07)] pt-2.5 text-[11.5px] text-[var(--overview-text-secondary)]">
        <div className="flex flex-wrap items-center gap-1.5">
          {hasActiveFilters ? (
            <>
              <span className="font-medium text-[#15181F]">Active:</span>
              {initialSearch && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#DFC28C]/60 bg-[#FBF0D9] px-2.5 py-0.5 text-[11px] font-medium text-[#54462E]">
                  Search: &ldquo;{initialSearch}&rdquo;
                </span>
              )}
              {initialStatus !== "all" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#DFC28C]/60 bg-[#FBF0D9] px-2.5 py-0.5 text-[11px] font-medium text-[#54462E]">
                  Status: {selectedStatusLabel}
                </span>
              )}
              {initialTimeframe !== "all" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#DFC28C]/60 bg-[#FBF0D9] px-2.5 py-0.5 text-[11px] font-medium text-[#54462E]">
                  Timeframe:{" "}
                  {initialTimeframe === "upcoming" ? "Upcoming" : "Past"}
                </span>
              )}
              <button
                type="button"
                onClick={onResetFilters}
                className="ml-1 hidden items-center gap-1 text-[11px] font-semibold text-[#9A6B2C] hover:underline sm:inline-flex cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Clear Filters
              </button>
            </>
          ) : (
            <span>
              Directory sorted by most recent start date · Organization scoped
            </span>
          )}
        </div>

        <span className="tabular-nums text-[var(--text-muted)]">
          {filteredTotalCount === 0
            ? `0 matching of ${totalOrgEvents.toLocaleString()} events`
            : `Showing ${rangeStart.toLocaleString()}–${rangeEnd.toLocaleString()} of ${filteredTotalCount.toLocaleString()} ${
                filteredTotalCount === 1 ? "event" : "events"
              } · Page ${currentPage} of ${totalPages}`}
        </span>
      </div>
    </div>
  );
}
