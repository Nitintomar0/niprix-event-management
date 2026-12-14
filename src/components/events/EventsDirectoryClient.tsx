"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  MapPin,
  Pencil,
  X,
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
import { EventCard } from "@/components/dashboard/EventCard";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { DataTable, type DataTableColumn } from "@/components/dashboard/DataTable";
import { EventSummaryMetrics } from "@/components/events/directory/EventSummaryMetrics";
import { EventsSearchToolbar } from "@/components/events/directory/EventsSearchToolbar";
import {
  EventCardActions,
  type EventActionFeedback,
} from "@/components/events/directory/EventCardActions";
import { EventsEmptyState } from "@/components/events/directory/EventsEmptyState";
import { gsap } from "@/lib/gsap";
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
  const shouldReduceMotion = useReducedMotion();
  const [isPending, startTransition] = useTransition();

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [trackedInitialSearch, setTrackedInitialSearch] =
    useState(initialSearch);
  const [copiedEventId, setCopiedEventId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] =
    useState<EventActionFeedback | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  if (initialSearch !== trackedInitialSearch) {
    setTrackedInitialSearch(initialSearch);
    setSearchInput(initialSearch);
  }

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  useGSAP(
    () => {
      if (
        shouldReduceMotion ||
        viewMode !== "grid" ||
        !gridContainerRef.current
      ) {
        return;
      }

      const cards = gridContainerRef.current.querySelectorAll<HTMLElement>(
        "[data-event-directory-card]"
      );
      if (cards.length === 0) return;

      // Animate first 12 cards on entrance so long directories remain responsive
      const targets = Array.from(cards).slice(0, 12);
      gsap.from(targets, {
        y: 14,
        opacity: 0,
        duration: 0.42,
        stagger: 0.045,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    {
      scope: gridContainerRef,
      dependencies: [
        shouldReduceMotion,
        viewMode,
        currentPage,
        initialStatus,
        initialTimeframe,
        initialSearch,
      ],
    }
  );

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

  const handleStatusChange = (nextStatus: DirectoryStatusFilter) => {
    clearPendingDebounce();
    navigateWithParams({
      search: searchInput,
      status: nextStatus,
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
              className="h-10 w-10 shrink-0 rounded-xl border border-[var(--overview-divider)] object-cover"
            />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFC28C]/50 bg-[#191814] font-serif text-sm font-medium text-[#F8D990]">
              {row.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <Link
              href={`/dashboard/events/${row.id}/edit`}
              className="block truncate font-serif text-base text-[#15181F] transition-colors hover:text-[#9A6B2C]"
            >
              {row.name}
            </Link>
            <p className="truncate text-xs text-[var(--overview-text-secondary)]">
              {row.category} ·{" "}
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                /event/{row.slug}
              </span>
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
          <p className="text-xs font-semibold text-[#15181F]">
            {row.dateLabel}
          </p>
          <p className="text-[11px] text-[var(--overview-text-secondary)] tabular-nums">
            {row.timeLabel}
          </p>
        </div>
      ),
    },
    {
      key: "location",
      header: "Format / Venue",
      render: (row) => (
        <span className="inline-flex max-w-[220px] items-center gap-1.5 truncate text-xs text-[var(--overview-text-secondary)]">
          {row.eventMode === "online" ? (
            <Globe className="h-3.5 w-3.5 shrink-0 text-[#9A7230]" />
          ) : (
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9A7230]" />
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
        <span className="text-xs font-semibold text-[#15181F] tabular-nums">
          {row.registrations.toLocaleString()} /{" "}
          <span className="font-normal text-[var(--overview-text-secondary)]">
            {row.capacity.toLocaleString()}
          </span>
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {row.status === "published" && (
            <>
              <button
                type="button"
                onClick={() => void handleCopyPublicUrl(row.id, row.slug)}
                title="Copy public URL"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] text-[var(--overview-text-secondary)] transition-colors hover:border-[#C9A66B]/60 hover:text-[#15181F] cursor-pointer"
              >
                {copiedEventId === row.id ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <a
                href={`/event/${row.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Open public page"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] text-[var(--overview-text-secondary)] transition-colors hover:border-[#C9A66B]/60 hover:text-[#15181F]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </>
          )}
          <Link
            href={`/dashboard/events/${row.id}/edit`}
            className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] px-3 text-xs font-semibold text-[#15181F] transition-colors hover:border-[#C9A66B]/65 hover:bg-[#F7EAD0]/70"
          >
            <Pencil className="h-3 w-3 text-[#9A7230]" />
            <span>Manage</span>
          </Link>
          <EventCardActions
            event={row}
            copied={copiedEventId === row.id}
            onCopyUrl={handleCopyPublicUrl}
            onFeedback={setActionFeedback}
            tone="ivory"
          />
        </div>
      ),
    },
  ];

  if (stats.total === 0) {
    return <EventsEmptyState mode="no-events" organizationName={organizationName} />;
  }

  return (
    <div className="space-y-5">
      {/* Organization-Wide Summary Metrics */}
      <EventSummaryMetrics
        stats={stats}
        activeStatus={initialStatus}
        onSelectStatus={handleStatusChange}
      />

      {/* Action Mutation Feedback Alert */}
      {actionFeedback && (
        <div
          role={actionFeedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 shadow-[0_4px_14px_rgba(36,32,25,0.06)]",
            actionFeedback.type === "success"
              ? "border-emerald-200 bg-emerald-50/90 text-emerald-950"
              : "border-rose-200 bg-rose-50/90 text-rose-950"
          )}
        >
          <div className="flex items-start gap-2.5">
            {actionFeedback.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            )}
            <div className="text-xs leading-relaxed">
              <p className="font-semibold">{actionFeedback.title}</p>
              <p className="mt-0.5 opacity-90">{actionFeedback.detail}</p>
              {actionFeedback.showPublishChecklist && actionFeedback.eventId && (
                <Link
                  href={`/dashboard/events/${actionFeedback.eventId}/publish`}
                  className="mt-1.5 inline-flex items-center gap-1 font-semibold underline"
                >
                  Open Publish Checklist
                  <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            aria-label="Dismiss notification"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search, Filters & View Controls */}
      <EventsSearchToolbar
        searchInput={searchInput}
        initialSearch={initialSearch}
        initialStatus={initialStatus}
        initialTimeframe={initialTimeframe}
        viewMode={viewMode}
        isPending={isPending}
        hasActiveFilters={hasActiveFilters}
        filteredTotalCount={filteredTotalCount}
        totalOrgEvents={stats.total}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        currentPage={currentPage}
        totalPages={totalPages}
        onSearchChange={handleSearchChange}
        onSearchSubmit={handleSearchSubmit}
        onStatusChange={handleStatusChange}
        onTimeframeChange={handleTimeframeChange}
        onViewModeChange={setViewMode}
        onResetFilters={resetFilters}
      />

      {/* Directory Listing */}
      <div
        aria-busy={isPending}
        className={cn(
          "space-y-5 transition-opacity duration-150",
          isPending && "opacity-65"
        )}
      >
        {filteredTotalCount === 0 || events.length === 0 ? (
          <EventsEmptyState
            mode="no-matches"
            organizationName={organizationName}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={resetFilters}
          />
        ) : viewMode === "grid" ? (
          <div
            ref={gridContainerRef}
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {events.map((event) => (
              <div key={event.id} data-event-directory-card>
                <EventCard
                  variant="editorial"
                  event={toCardModel(event)}
                  bannerUrl={event.bannerUrl}
                  titleHref={`/dashboard/events/${event.id}/edit`}
                  registrationOpen={event.registrationOpen}
                  headerAction={
                    <EventCardActions
                      event={event}
                      copied={copiedEventId === event.id}
                      onCopyUrl={handleCopyPublicUrl}
                      onFeedback={setActionFeedback}
                      tone="dark-cover"
                    />
                  }
                  footer={
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-mono text-[var(--text-muted)]">
                          /event/{event.slug}
                        </span>

                        {event.status === "published" && (
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyPublicUrl(event.id, event.slug)
                              }
                              title="Copy public URL"
                              className="inline-flex items-center gap-1 font-medium text-[#9A6B2C] transition-colors hover:text-[#15181F] cursor-pointer"
                            >
                              {copiedEventId === event.id ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-700" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Copy link</span>
                                </>
                              )}
                            </button>
                            <a
                              href={`/event/${event.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open public page"
                              className="inline-flex items-center gap-1 font-medium text-[#9A6B2C] transition-colors hover:text-[#15181F]"
                            >
                              <span>View</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/dashboard/events/${event.id}/participants`}
                            className="inline-flex h-7 items-center rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] px-2.5 text-[11px] font-medium text-[var(--overview-text-secondary)] transition-colors hover:border-[#C9A66B]/60 hover:text-[#15181F]"
                          >
                            Participants
                          </Link>
                          <Link
                            href={`/dashboard/events/${event.id}/publish`}
                            className="inline-flex h-7 items-center rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] px-2.5 text-[11px] font-medium text-[var(--overview-text-secondary)] transition-colors hover:border-[#C9A66B]/60 hover:text-[#15181F]"
                          >
                            Publish
                          </Link>
                        </div>

                        <Link
                          href={`/dashboard/events/${event.id}/edit`}
                          className="group/manage inline-flex items-center gap-1 text-xs font-semibold text-[#15181F] transition-colors hover:text-[#9A6B2C]"
                        >
                          <span>Manage Event</span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover/manage:translate-x-0.5" />
                        </Link>
                      </div>
                    </div>
                  }
                />
              </div>
            ))}
          </div>
        ) : (
          <DataTable
            columns={tableColumns}
            data={events}
            rowKey={(row) => row.id}
            caption={`${organizationName} event directory`}
            className="rounded-2xl border-[var(--overview-divider)] bg-[var(--overview-card-bg)]"
          />
        )}

        {/* Server-Side Pagination Controls */}
        {filteredTotalCount > 0 && (
          <nav
            aria-label="Events directory pagination"
            className="flex flex-col gap-3 rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-xs text-[var(--overview-text-secondary)] tabular-nums">
              Page{" "}
              <strong className="font-semibold text-[#15181F]">
                {currentPage}
              </strong>{" "}
              of{" "}
              <strong className="font-semibold text-[#15181F]">
                {totalPages}
              </strong>{" "}
              ·{" "}
              <strong className="font-semibold text-[#15181F]">
                {filteredTotalCount.toLocaleString()}
              </strong>{" "}
              matching {filteredTotalCount === 1 ? "event" : "events"}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              {prevPageHref ? (
                <Link
                  href={prevPageHref}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-3 text-xs font-medium text-[#15181F] transition-colors hover:border-[#C9A66B]/60 hover:bg-[var(--overview-card-secondary)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </Link>
              ) : (
                <span className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)]/50 px-3 text-xs font-medium text-[var(--text-muted)] opacity-60">
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </span>
              )}

              <div className="hidden items-center gap-1 sm:flex">
                {pageTokens.map((token) =>
                  typeof token === "number" ? (
                    token === currentPage ? (
                      <span
                        key={token}
                        aria-current="page"
                        className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-[#191814] px-2.5 text-xs font-semibold text-[#F8D990] tabular-nums shadow-[0_2px_6px_rgba(17,17,15,0.25)]"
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
                        className="inline-flex h-8 min-w-8 items-center justify-center rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-2.5 text-xs font-medium text-[var(--overview-text-secondary)] transition-colors hover:border-[#C9A66B]/60 hover:text-[#15181F] tabular-nums"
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
                <Link
                  href={nextPageHref}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-3 text-xs font-medium text-[#15181F] transition-colors hover:border-[#C9A66B]/60 hover:bg-[var(--overview-card-secondary)]"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <span className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)]/50 px-3 text-xs font-medium text-[var(--text-muted)] opacity-60">
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
