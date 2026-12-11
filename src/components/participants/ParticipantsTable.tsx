"use client";

import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Mail,
  Phone,
  Ticket,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/common/EmptyState";
import { DataTable, type DataTableColumn } from "@/components/dashboard/DataTable";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { buildParticipantsHref } from "@/lib/participants/filters";
import { cn } from "@/lib/utils";
import type {
  ParsedParticipantQueryParams,
  ParticipantListItem,
} from "@/types/participants";

interface ParticipantsTableProps {
  scope: "organization" | "event";
  lockedEventId?: string;
  basePath: string;
  participants: ParticipantListItem[];
  filteredTotalCount: number;
  unfilteredTotalCount: number;
  hasAnyEvents: boolean;
  hasActiveFilters: boolean;
  currentPage: number;
  totalPages: number;
  isPending: boolean;
  queryState: Omit<ParsedParticipantQueryParams, "hadInvalidPage" | "page">;
  onResetFilters: () => void;
  onInspectParticipant: (registrationId: string) => void;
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

export function ParticipantsTable({
  scope,
  lockedEventId,
  basePath,
  participants,
  filteredTotalCount,
  unfilteredTotalCount,
  hasAnyEvents,
  hasActiveFilters,
  currentPage,
  totalPages,
  isPending,
  queryState,
  onResetFilters,
  onInspectParticipant,
}: ParticipantsTableProps) {
  const columns: DataTableColumn<ParticipantListItem>[] = [
    {
      key: "participant",
      header: "Participant",
      render: (row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => onInspectParticipant(row.id)}
            className="text-left font-medium text-ink-900 hover:text-cobalt-700 transition-colors cursor-pointer"
          >
            {row.participantName}
          </button>
          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
            {row.email}
          </p>
        </div>
      ),
    },
    {
      key: "code",
      header: "Registration ID",
      render: (row) => (
        <button
          type="button"
          onClick={() => onInspectParticipant(row.id)}
          className="inline-flex items-center rounded-md border border-cobalt-100 bg-cobalt-50 px-2 py-0.5 font-mono text-xs font-semibold text-cobalt-700 hover:bg-cobalt-100 transition-colors cursor-pointer whitespace-nowrap"
        >
          {row.registrationCode}
        </button>
      ),
    },
    ...(scope === "organization"
      ? [
          {
            key: "event",
            header: "Event",
            render: (row: ParticipantListItem) => (
              <Link
                href={`/dashboard/events/${row.eventId}/participants`}
                className="font-medium text-ink-900 hover:text-cobalt-700 transition-colors line-clamp-1 max-w-[200px]"
              >
                {row.eventName}
              </Link>
            ),
          } satisfies DataTableColumn<ParticipantListItem>,
        ]
      : []),
    {
      key: "ticket",
      header: "Ticket Category",
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-900">
          <Ticket className="h-3.5 w-3.5 text-cobalt-600 shrink-0" />
          <span className="truncate max-w-[160px]">{row.ticketCategoryName}</span>
        </span>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (row) => (
        <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
          {row.phone || "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <EventStatusBadge kind="registration" status={row.status} />
      ),
    },
    {
      key: "registeredAt",
      header: "Registered",
      render: (row) => (
        <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
          {row.registeredAtLabel}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Details",
      align: "right",
      render: (row) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onInspectParticipant(row.id)}
        >
          <Eye className="h-3.5 w-3.5" />
          View Details
        </Button>
      ),
    },
  ];

  const pageTokens = getVisiblePageTokens(currentPage, totalPages);

  const prevPageHref =
    currentPage > 1
      ? buildParticipantsHref(
          basePath,
          { ...queryState, page: currentPage - 1 },
          { lockedEventId }
        )
      : null;

  const nextPageHref =
    currentPage < totalPages
      ? buildParticipantsHref(
          basePath,
          { ...queryState, page: currentPage + 1 },
          { lockedEventId }
        )
      : null;

  if (!hasAnyEvents && scope === "organization") {
    return (
      <EmptyState
        icon={Users}
        title="No events created yet"
        description="Create and publish an event with a registration form and ticket categories to start receiving participant registrations."
        actionLabel="Create Event"
        actionHref="/dashboard/events/new"
      />
    );
  }

  if (unfilteredTotalCount === 0) {
    return (
      <EmptyState
        icon={Users}
        title={
          scope === "event"
            ? "No registrations recorded for this event yet"
            : "No participant registrations yet"
        }
        description={
          scope === "event"
            ? "Once attendees register on your public event page, their registration ID, pass selection, email status, and custom form responses will appear here."
            : "Once attendees register for any of your published events, their records will appear here in real time."
        }
      />
    );
  }

  if (filteredTotalCount === 0 || participants.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No matching participants"
        description="No participant records match your current search or filter selection."
        actionLabel={hasActiveFilters ? "Reset Filters" : undefined}
        onAction={hasActiveFilters ? onResetFilters : undefined}
      />
    );
  }

  return (
    <div
      aria-busy={isPending}
      className={cn("space-y-4 transition-opacity", isPending && "opacity-65")}
    >
      {/* Desktop Data Table */}
      <div className="hidden lg:block">
        <DataTable
          columns={columns}
          data={participants}
          rowKey={(row) => row.id}
          caption="Participant registrations"
          minWidthClassName="min-w-[900px]"
        />
      </div>

      {/* Tablet & Mobile Cards */}
      <div className="grid gap-3 lg:hidden">
        {participants.map((row) => (
          <Card
            key={row.id}
            className="border-[var(--border-subtle)] bg-surface p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-ink-900 truncate">
                  {row.participantName}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] break-all">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  {row.email}
                </p>
              </div>
              <EventStatusBadge kind="registration" status={row.status} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border border-cobalt-100 bg-cobalt-50 px-2 py-0.5 font-mono text-xs font-semibold text-cobalt-700">
                {row.registrationCode}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-900">
                <Ticket className="h-3.5 w-3.5 text-cobalt-600" />
                {row.ticketCategoryName}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
              <div className="space-y-0.5 min-w-0">
                {scope === "organization" && (
                  <p className="truncate font-medium text-ink-900">
                    {row.eventName}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span className="tabular-nums">{row.registeredAtLabel}</span>
                  {row.phone && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Phone className="h-3 w-3" />
                      {row.phone}
                    </span>
                  )}
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onInspectParticipant(row.id)}
              >
                <Eye className="h-3.5 w-3.5" />
                Details
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Pagination Bar */}
      <nav
        aria-label="Participants pagination"
        className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="text-xs text-[var(--text-secondary)] tabular-nums">
          Page <strong className="font-semibold text-ink-900">{currentPage}</strong>{" "}
          of <strong className="font-semibold text-ink-900">{totalPages}</strong>{" "}
          ·{" "}
          <strong className="font-semibold text-ink-900">
            {filteredTotalCount.toLocaleString()}
          </strong>{" "}
          matching {filteredTotalCount === 1 ? "participant" : "participants"}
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
                    href={buildParticipantsHref(
                      basePath,
                      { ...queryState, page: token },
                      { lockedEventId }
                    )}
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
    </div>
  );
}
