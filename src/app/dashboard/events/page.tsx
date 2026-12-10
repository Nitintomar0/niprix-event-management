"use client";

import { useMemo, useState } from "react";
import { CalendarX2, LayoutGrid, List } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { SearchInput } from "@/components/common/SearchInput";
import { FilterSelect, type FilterOption } from "@/components/common/FilterSelect";
import { EmptyState } from "@/components/common/EmptyState";
import { EventCard } from "@/components/dashboard/EventCard";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { DataTable, type DataTableColumn } from "@/components/dashboard/DataTable";
import { MotionFadeIn } from "@/components/animations/MotionPrimitives";
import { DEMO_EVENTS } from "@/constants/dashboard";
import { cn } from "@/lib/utils";
import type { EventStatus, NiprixEvent } from "@/types/dashboard";

type TimeframeFilter = "all" | "upcoming" | "past";
type ViewMode = "grid" | "table";

const STATUS_OPTIONS: FilterOption[] = [
  { label: "All Statuses", value: "all" },
  { label: "Active", value: "active" },
  { label: "Upcoming", value: "upcoming" },
  { label: "Draft", value: "draft" },
  { label: "Completed", value: "completed" },
];

const EVENT_TABLE_COLUMNS: DataTableColumn<NiprixEvent>[] = [
  {
    key: "event",
    header: "Event",
    render: (row) => (
      <div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
            {row.code}
          </span>
          <span className="font-medium text-ink-900">{row.title}</span>
        </div>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          {row.category} · {row.tracks} {row.tracks === 1 ? "Track" : "Tracks"}
        </p>
      </div>
    ),
  },
  {
    key: "date",
    header: "Date & Time",
    render: (row) => (
      <div>
        <p className="text-xs font-medium text-ink-900 whitespace-nowrap">
          {row.dateLabel}
        </p>
        <p className="text-[11px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
          {row.timeLabel}
        </p>
      </div>
    ),
  },
  {
    key: "venue",
    header: "Venue",
    render: (row) => (
      <div>
        <p className="text-xs font-medium text-ink-900">{row.venue}</p>
        <p className="text-xs text-[var(--text-muted)]">{row.city}</p>
      </div>
    ),
  },
  {
    key: "registrations",
    header: "Registrations",
    render: (row) => {
      const pct = Math.min(
        100,
        Math.round((row.registrations / row.capacity) * 100)
      );
      return (
        <div className="w-36">
          <div className="mb-1 flex items-center justify-between text-xs font-medium text-ink-900 tabular-nums">
            <span>
              {row.registrations.toLocaleString()}/{row.capacity.toLocaleString()}
            </span>
            <span className="text-[var(--text-muted)]">{pct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className={cn(
                "h-full rounded-full",
                pct >= 90 && row.status !== "completed"
                  ? "bg-coral-500"
                  : "bg-cobalt-600"
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      );
    },
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    render: (row) => <EventStatusBadge status={row.status} />,
  },
];

export default function EventsWorkspacePage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [timeframe, setTimeframe] = useState<TimeframeFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  const counts = useMemo(
    () => ({
      all: DEMO_EVENTS.length,
      upcoming: DEMO_EVENTS.filter((e) => e.timeframe === "upcoming").length,
      past: DEMO_EVENTS.filter((e) => e.timeframe === "past").length,
    }),
    []
  );

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return DEMO_EVENTS.filter((event) => {
      if (timeframe !== "all" && event.timeframe !== timeframe) {
        return false;
      }
      if (
        statusFilter !== "all" &&
        event.status !== (statusFilter as EventStatus)
      ) {
        return false;
      }
      if (!query) {
        return true;
      }

      return (
        event.title.toLowerCase().includes(query) ||
        event.venue.toLowerCase().includes(query) ||
        event.city.toLowerCase().includes(query) ||
        event.code.toLowerCase().includes(query) ||
        event.category.toLowerCase().includes(query)
      );
    });
  }, [search, statusFilter, timeframe]);

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setTimeframe("all");
  };

  const hasActiveFilters =
    search.trim().length > 0 || statusFilter !== "all" || timeframe !== "all";

  return (
    <PageContainer className="space-y-6">
      <PageHeading
        animateTitle
        eyebrow="Events Directory"
        meta={
          <Badge variant="muted" className="text-[11px] tabular-nums">
            Demo Dataset · {DEMO_EVENTS.length} Programs
          </Badge>
        }
        title="Events Workspace"
        description="Inspect upcoming summits, active registration programs, and completed archives across Northstar Forum Group."
      />

      {/* Filter & View Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-surface p-3.5 shadow-[var(--shadow-xs)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by event, venue, city, or code..."
            ariaLabel="Search events"
            className="sm:max-w-xs"
          />

          <FilterSelect
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_OPTIONS}
            className="w-full sm:w-48"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Timeframe Tabs */}
          <div
            role="group"
            aria-label="Filter by timeframe"
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-surface-muted/70 p-0.5"
          >
            {(
              [
                { key: "all", label: "All", count: counts.all },
                { key: "upcoming", label: "Upcoming", count: counts.upcoming },
                { key: "past", label: "Past", count: counts.past },
              ] as const
            ).map((tab) => {
              const active = timeframe === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTimeframe(tab.key)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-surface text-ink-900 shadow-[var(--shadow-xs)]"
                      : "text-[var(--text-secondary)] hover:text-ink-900"
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grid / Table Toggle */}
          <div
            role="group"
            aria-label="Layout view"
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-surface-muted/70 p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              aria-label="Grid view"
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer",
                viewMode === "grid"
                  ? "bg-surface text-ink-900 shadow-[var(--shadow-xs)]"
                  : "text-[var(--text-muted)] hover:text-ink-900"
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-pressed={viewMode === "table"}
              aria-label="Table view"
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer",
                viewMode === "table"
                  ? "bg-surface text-ink-900 shadow-[var(--shadow-xs)]"
                  : "text-[var(--text-muted)] hover:text-ink-900"
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Results Summary */}
      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span>
          Showing{" "}
          <strong className="font-semibold text-ink-900 tabular-nums">
            {filteredEvents.length}
          </strong>{" "}
          of{" "}
          <strong className="font-semibold text-ink-900 tabular-nums">
            {DEMO_EVENTS.length}
          </strong>{" "}
          sample events
        </span>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Clear filters
          </Button>
        )}
      </div>

      {/* Event List */}
      {filteredEvents.length === 0 ? (
        <EmptyState
          icon={CalendarX2}
          title="No events match your filters"
          description="Try broadening your search keywords or switching the timeframe and status filters."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : viewMode === "grid" ? (
        <MotionFadeIn className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((eventItem) => (
            <EventCard key={eventItem.id} event={eventItem} />
          ))}
        </MotionFadeIn>
      ) : (
        <MotionFadeIn>
          <DataTable
            columns={EVENT_TABLE_COLUMNS}
            data={filteredEvents}
            rowKey={(row) => row.id}
            caption="Filtered events directory"
            minWidthClassName="min-w-[720px]"
          />
        </MotionFadeIn>
      )}
    </PageContainer>
  );
}
