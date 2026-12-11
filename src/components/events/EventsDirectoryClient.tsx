"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  ExternalLink,
  Globe,
  LayoutGrid,
  LayoutTemplate,
  MapPin,
  Pencil,
  Rocket,
  Table2,
  Ticket,
  Users,
} from "lucide-react";
import {
  buildEventsDirectoryHref,
  type DirectoryStatusFilter,
  type DirectoryTimeframeFilter,
} from "@/lib/events/directory-params";
import type {
  DirectoryEventItem,
  OrganizationEventStats,
} from "@/lib/events/queries";
import type { DashboardEventCardModel } from "@/types/dashboard";
import { SearchInput } from "@/components/common/SearchInput";
import { FilterSelect, type FilterOption } from "@/components/common/FilterSelect";
import { EmptyState } from "@/components/common/EmptyState";
import { EventCard } from "@/components/dashboard/EventCard";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { DataTable, type DataTableColumn } from "@/components/dashboard/DataTable";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EventsDirectoryClientProps {
  events: DirectoryEventItem[];
  organizationName: string;
  stats: OrganizationEventStats;
  filteredTotalCount: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  initialSearch: string;
  initialStatus: DirectoryStatusFilter;
  initialTimeframe: DirectoryTimeframeFilter;
}

const STATUS_FILTER_OPTIONS: FilterOption[] = [
  { label: "All Statuses", value: "all" },
  { label: "Draft", value: "draft" },
  { label: "Published", value: "published" },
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

function toCardModel(item: DirectoryEventItem): DashboardEventCardModel {
  return {
    id: item.id,
    code: item.eventMode === "online" ? "Online" : "In-Person",
    title: item.name,
    category: item.category,
    dateLabel: item.dateLabel,
    timeLabel: item.timeLabel,
    isoDate: item.startAt,
    venue: item.venueLabel,
    city: "",
    modeLabel: item.eventMode === "online" ? "Online" : "In-person",
    status: item.status,
    timeframe: item.timeframe,
    registrations: item.registrations,
    capacity: item.capacity,
    remainingSeats: item.remainingSeats,
    coverTheme: item.coverTheme,
  };
}

function getVisiblePageTokens(
  currentPage: number,
  totalPages: number
): Array<number | "ellipsis-left" | "ellipsis-right"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const tokens: Array<number | "ellipsis-left" | "ellipsis-right"> = [1];

  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 2) {
    tokens.push("ellipsis-left");
  }

  for (let p = windowStart; p <= windowEnd; p += 1) {
    tokens.push(p);
  }

  if (windowEnd < totalPages - 1) {
    tokens.push("ellipsis-right");
  }

  tokens.push(totalPages);
  return tokens;
}

export function EventsDirectoryClient({
  events,
  organizationName,
  stats,
  filteredTotalCount,
  currentPage,
  totalPages,
  pageSize,
  initialSearch,
  initialStatus,
  initialTimeframe,
}: EventsDirectoryClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [trackedInitialSearch, setTrackedInitialSearch] =
    useState(initialSearch);
  const [copiedEventId, setCopiedEventId] = useState<string | null>(null);

  const handleCopyPublicUrl = async (eventId: string, slug: string) => {
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      await navigator.clipboard.writeText(`${origin}/event/${slug}`);
      setCopiedEventId(eventId);
      setTimeout(() => {
        setCopiedEventId((prev) => (prev === eventId ? null : prev));
      }, 2000);
    } catch {
      // ignore clipboard errors gracefully
    }
  };
  if (initialSearch !== trackedInitialSearch) {
    setTrackedInitialSearch(initialSearch);
    setSearchInput(initialSearch);
  }

  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const clearPendingDebounce = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  };

  const navigateWithParams = (next: {
    search?: string;
    status?: DirectoryStatusFilter;
    timeframe?: DirectoryTimeframeFilter;
    page?: number;
  }) => {
    const href = buildEventsDirectoryHref({
      search: next.search ?? searchInput,
      status: next.status ?? initialStatus,
      timeframe: next.timeframe ?? initialTimeframe,
      page: next.page ?? 1,
    });
    startTransition(() => {
      router.push(href);
    });
  };

  const handleSearchChange = (nextValue: string) => {
    setSearchInput(nextValue);
    clearPendingDebounce();

    const trimmed = nextValue.trim();
    if (trimmed === "" && initialSearch !== "") {
      navigateWithParams({ search: "", page: 1 });
      return;
    }

    debounceTimerRef.current = setTimeout(() => {
      navigateWithParams({ search: nextValue, page: 1 });
    }, 300);
  };

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearPendingDebounce();
    navigateWithParams({ search: searchInput, page: 1 });
  };

  const handleStatusChange = (nextStatus: string) => {
    clearPendingDebounce();
    navigateWithParams({
      search: searchInput,
      status: nextStatus as DirectoryStatusFilter,
      page: 1,
    });
  };

  const handleTimeframeChange = (nextTimeframe: DirectoryTimeframeFilter) => {
    clearPendingDebounce();
    navigateWithParams({
      search: searchInput,
      timeframe: nextTimeframe,
      page: 1,
    });
  };

  const hasActiveFilters =
    initialSearch.length > 0 ||
    initialStatus !== "all" ||
    initialTimeframe !== "all";

  const resetFilters = () => {
    clearPendingDebounce();
    setSearchInput("");
    startTransition(() => {
      router.push("/dashboard/events");
    });
  };

  const rangeStart =
    filteredTotalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd =
    filteredTotalCount === 0
      ? 0
      : Math.min(filteredTotalCount, rangeStart + events.length - 1);

  const prevPageHref =
    currentPage > 1
      ? buildEventsDirectoryHref({
          search: initialSearch,
          status: initialStatus,
          timeframe: initialTimeframe,
          page: currentPage - 1,
        })
      : null;

  const nextPageHref =
    currentPage < totalPages
      ? buildEventsDirectoryHref({
          search: initialSearch,
          status: initialStatus,
          timeframe: initialTimeframe,
          page: currentPage + 1,
        })
      : null;

  const pageTokens = getVisiblePageTokens(currentPage, totalPages);

  const tableColumns: DataTableColumn<DirectoryEventItem>[] = [
    {
      key: "event",
      header: "Event",
      render: (row) => (
        <div className="flex min-w-0 items-center gap-3">
          {row.logoUrl || row.bannerUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={row.logoUrl ?? row.bannerUrl ?? ""}
              alt={`${row.name} thumbnail`}
              className="h-9 w-9 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-surface-muted text-xs font-semibold text-navy-900">
              {row.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <Link
              href={`/dashboard/events/${row.id}/edit`}
              className="block truncate font-medium text-ink-900 transition-colors hover:text-cobalt-700"
            >
              {row.name}
            </Link>
            <p className="truncate text-xs text-[var(--text-muted)]">
              {row.category} · <span className="font-mono">/event/{row.slug}</span>
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "schedule",
      header: "Date & Time",
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-sm font-medium text-ink-900">{row.dateLabel}</p>
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            {row.timeLabel}
          </p>
        </div>
      ),
    },
    {
      key: "location",
      header: "Mode / Venue",
      render: (row) => (
        <span className="inline-flex max-w-[200px] items-center gap-1.5 truncate text-xs text-[var(--text-secondary)]">
          {row.eventMode === "online" ? (
            <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          ) : (
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          )}
          <span className="truncate">{row.venueLabel}</span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          <EventStatusBadge status={row.status} />
          <span className="text-[11px] text-[var(--text-muted)]">
            {row.registrationOpen ? "Reg Open" : "Reg Closed"}
          </span>
        </div>
      ),
    },
    {
      key: "registrations",
      header: "Capacity",
      align: "right",
      render: (row) => (
        <span className="font-medium text-ink-900 tabular-nums">
          {row.registrations.toLocaleString()} / {row.capacity.toLocaleString()}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${row.id}/page-builder`}>
              <LayoutTemplate className="h-3.5 w-3.5" />
              Page
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${row.id}/form-builder`}>
              <ClipboardList className="h-3.5 w-3.5" />
              Form
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${row.id}/tickets`}>
              <Ticket className="h-3.5 w-3.5" />
              Tickets
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${row.id}/publish`}>
              <Rocket className="h-3.5 w-3.5" />
              Publish
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${row.id}/participants`}>
              <Users className="h-3.5 w-3.5" />
              Participants
            </Link>
          </Button>
          {row.status === "published" && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                title="Copy public URL"
                onClick={() => void handleCopyPublicUrl(row.id, row.slug)}
              >
                {copiedEventId === row.id ? (
                  <Check className="h-3.5 w-3.5 text-[var(--status-success-text)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
              <Button variant="ghost" size="sm" title="Open public event page" asChild>
                <a
                  href={`/event/${row.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/dashboard/events/${row.id}/edit`}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Link>
          </Button>
        </div>
      ),
    },
  ];

  if (stats.total === 0) {
    return (
      <EmptyState
        icon={Calendar}
        title={`No events created for ${organizationName}`}
        description="Start by creating your first draft event. You can configure event details, schedule, venue or online format, capacity, and optional branding media."
        actionLabel="Create Your First Event"
        actionHref="/dashboard/events/new"
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Organization-Wide Status Overview Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-surface px-4 py-3 text-xs text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span>
            <strong className="font-semibold text-ink-900 tabular-nums">
              {stats.total.toLocaleString()}
            </strong>{" "}
            total
          </span>
          <span>
            <strong className="font-semibold text-ink-900 tabular-nums">
              {stats.draft.toLocaleString()}
            </strong>{" "}
            draft
          </span>
          <span>
            <strong className="font-semibold text-ink-900 tabular-nums">
              {stats.published.toLocaleString()}
            </strong>{" "}
            published
          </span>
          <span>
            <strong className="font-semibold text-ink-900 tabular-nums">
              {stats.cancelled.toLocaleString()}
            </strong>{" "}
            cancelled
          </span>
        </div>
        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
          {filteredTotalCount === 0
            ? `0 matching of ${stats.total.toLocaleString()} organization events`
            : `Showing ${rangeStart.toLocaleString()}–${rangeEnd.toLocaleString()} of ${filteredTotalCount.toLocaleString()} matching ${
                filteredTotalCount === 1 ? "event" : "events"
              } · Page ${currentPage} of ${totalPages}`}
        </span>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <form onSubmit={handleSearchSubmit} className="w-full sm:max-w-sm">
            <SearchInput
              value={searchInput}
              onChange={handleSearchChange}
              placeholder="Search by title, category, slug, or venue..."
              ariaLabel="Search organization events"
            />
          </form>

          <FilterSelect
            label="Status"
            value={initialStatus}
            onChange={handleStatusChange}
            options={STATUS_FILTER_OPTIONS}
            className="w-full sm:w-44"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
          {/* Timeframe Tabs */}
          <div
            role="tablist"
            aria-label="Filter events by timeframe"
            className="inline-flex rounded-lg border border-[var(--border-default)] bg-surface p-0.5 shadow-[var(--shadow-xs)]"
          >
            {TIMEFRAME_TABS.map((tab) => {
              const active = initialTimeframe === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleTimeframeChange(tab.value)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-navy-900 text-white"
                      : "text-[var(--text-secondary)] hover:text-ink-900"
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Grid / Table View Toggle */}
          <div
            role="group"
            aria-label="Display layout"
            className="inline-flex rounded-lg border border-[var(--border-default)] bg-surface p-0.5 shadow-[var(--shadow-xs)]"
          >
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              className={cn(
                "inline-flex h-7 w-8 items-center justify-center rounded-md transition-colors cursor-pointer",
                viewMode === "grid"
                  ? "bg-navy-900 text-white"
                  : "text-[var(--text-muted)] hover:text-ink-900"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              aria-pressed={viewMode === "table"}
              className={cn(
                "inline-flex h-7 w-8 items-center justify-center rounded-md transition-colors cursor-pointer",
                viewMode === "table"
                  ? "bg-navy-900 text-white"
                  : "text-[var(--text-muted)] hover:text-ink-900"
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      <div
        aria-busy={isPending}
        className={cn("space-y-5 transition-opacity", isPending && "opacity-65")}
      >
        {filteredTotalCount === 0 || events.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No matching events"
            description={`No events in ${organizationName} match your current search or filter criteria.`}
            actionLabel={hasActiveFilters ? "Clear Filters" : undefined}
            onAction={hasActiveFilters ? resetFilters : undefined}
          />
        ) : viewMode === "grid" ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={toCardModel(event)}
                bannerUrl={event.bannerUrl}
                footer={
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                        /event/{event.slug}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                            event.registrationOpen
                              ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
                              : "border-[var(--border-subtle)] bg-surface-muted text-[var(--text-muted)]"
                          )}
                        >
                          {event.registrationOpen ? "Reg Open" : "Reg Closed"}
                        </span>
                        {event.status === "published" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyPublicUrl(event.id, event.slug)
                              }
                              title="Copy public URL"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-cobalt-700 hover:text-cobalt-800 cursor-pointer"
                            >
                              {copiedEventId === event.id ? (
                                <>
                                  <Check className="h-3 w-3 text-[var(--status-success-text)]" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy
                                </>
                              )}
                            </button>
                            <a
                              href={`/event/${event.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open public page"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-cobalt-700 hover:underline"
                            >
                              View
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          href={`/dashboard/events/${event.id}/page-builder`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-ink-900 transition-colors hover:text-cobalt-700"
                        >
                          <LayoutTemplate className="h-3.5 w-3.5 text-cobalt-600" />
                          Page
                        </Link>
                        <Link
                          href={`/dashboard/events/${event.id}/form-builder`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-ink-900 transition-colors hover:text-cobalt-700"
                        >
                          <ClipboardList className="h-3.5 w-3.5 text-cobalt-600" />
                          Form
                        </Link>
                        <Link
                          href={`/dashboard/events/${event.id}/tickets`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-ink-900 transition-colors hover:text-cobalt-700"
                        >
                          <Ticket className="h-3.5 w-3.5 text-cobalt-600" />
                          Tickets
                        </Link>
                        <Link
                          href={`/dashboard/events/${event.id}/publish`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-ink-900 transition-colors hover:text-cobalt-700"
                        >
                          <Rocket className="h-3.5 w-3.5 text-cobalt-600" />
                          Publish
                        </Link>
                        <Link
                          href={`/dashboard/events/${event.id}/participants`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-ink-900 transition-colors hover:text-cobalt-700"
                        >
                          <Users className="h-3.5 w-3.5 text-cobalt-600" />
                          Participants
                        </Link>
                      </div>
                      <Link
                        href={`/dashboard/events/${event.id}/edit`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-cobalt-700 transition-colors hover:text-navy-900"
                      >
                        Edit
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                }
              />
            ))}
          </div>
        ) : (
          <DataTable
            columns={tableColumns}
            data={events}
            rowKey={(row) => row.id}
            caption={`${organizationName} event directory`}
          />
        )}

        {/* Server-Side Pagination Controls */}
        {filteredTotalCount > 0 && (
          <nav
            aria-label="Events directory pagination"
            className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
              Page{" "}
              <strong className="font-semibold text-ink-900">
                {currentPage}
              </strong>{" "}
              of{" "}
              <strong className="font-semibold text-ink-900">
                {totalPages}
              </strong>{" "}
              ·{" "}
              <strong className="font-semibold text-ink-900">
                {filteredTotalCount.toLocaleString()}
              </strong>{" "}
              matching {filteredTotalCount === 1 ? "event" : "events"}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              {prevPageHref ? (
                <Button variant="outline" size="sm" asChild>
                  <Link href={prevPageHref}>
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
              )}

              <div className="hidden items-center gap-1 sm:flex">
                {pageTokens.map((token) =>
                  typeof token === "number" ? (
                    token === currentPage ? (
                      <span
                        key={token}
                        aria-current="page"
                        className="inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-navy-900 px-2.5 text-xs font-semibold text-white tabular-nums"
                      >
                        {token}
                      </span>
                    ) : (
                      <Link
                        key={token}
                        href={buildEventsDirectoryHref({
                          search: initialSearch,
                          status: initialStatus,
                          timeframe: initialTimeframe,
                          page: token,
                        })}
                        className="inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-default)] hover:text-ink-900 tabular-nums"
                      >
                        {token}
                      </Link>
                    )
                  ) : (
                    <span
                      key={token}
                      aria-hidden="true"
                      className="px-1.5 text-xs text-[var(--text-muted)]"
                    >
                      …
                    </span>
                  )
                )}
              </div>

              {nextPageHref ? (
                <Button variant="outline" size="sm" asChild>
                  <Link href={nextPageHref}>
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
