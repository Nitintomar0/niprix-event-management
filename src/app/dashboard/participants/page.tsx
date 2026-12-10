"use client";

import { useMemo, useState } from "react";
import { Clock, UserCheck, UserRoundX, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { SearchInput } from "@/components/common/SearchInput";
import { FilterSelect, type FilterOption } from "@/components/common/FilterSelect";
import { EmptyState } from "@/components/common/EmptyState";
import { DataTable, type DataTableColumn } from "@/components/dashboard/DataTable";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { MotionFadeIn } from "@/components/animations/MotionPrimitives";
import {
  DEMO_EVENTS,
  DEMO_PARTICIPANTS,
  TICKET_CATEGORIES,
} from "@/constants/dashboard";
import type {
  ParticipantRecord,
  RegistrationStatus,
  TicketCategory,
} from "@/types/dashboard";

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const PARTICIPANT_COLUMNS: DataTableColumn<ParticipantRecord>[] = [
  {
    key: "participant",
    header: "Participant",
    render: (row) => (
      <div className="flex items-center gap-3">
        <Avatar
          initials={getInitials(row.name)}
          label={row.name}
          size="sm"
          tone="blue"
        />
        <div className="min-w-0">
          <p className="truncate font-medium text-ink-900">{row.name}</p>
          <p className="truncate text-xs text-[var(--text-muted)]">
            {row.email} · {row.company}
          </p>
        </div>
      </div>
    ),
  },
  {
    key: "passSerial",
    header: "Pass ID",
    render: (row) => (
      <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
        {row.passSerial}
      </span>
    ),
  },
  {
    key: "event",
    header: "Event",
    render: (row) => (
      <span className="line-clamp-1 max-w-[210px] text-xs font-medium text-ink-900">
        {row.eventTitle}
      </span>
    ),
  },
  {
    key: "ticketCategory",
    header: "Ticket Category",
    render: (row) => (
      <Badge variant="outline" className="text-[11px] whitespace-nowrap">
        {row.ticketCategory}
      </Badge>
    ),
  },
  {
    key: "registeredAt",
    header: "Registration Date",
    render: (row) => (
      <span className="text-xs text-[var(--text-muted)] tabular-nums whitespace-nowrap">
        {row.registeredAt}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    render: (row) => (
      <EventStatusBadge kind="registration" status={row.status} />
    ),
  },
];

const STATUS_OPTIONS: FilterOption[] = [
  { label: "All Statuses", value: "all" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Checked In", value: "checked_in" },
  { label: "Waitlisted", value: "waitlisted" },
  { label: "Cancelled", value: "cancelled" },
];

export default function ParticipantsWorkspacePage() {
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [ticketFilter, setTicketFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const eventOptions = useMemo<FilterOption[]>(
    () => [
      { label: "All Events", value: "all" },
      ...DEMO_EVENTS.map((event) => ({
        label: event.title,
        value: event.id,
      })),
    ],
    []
  );

  const ticketOptions = useMemo<FilterOption[]>(
    () => [
      { label: "All Categories", value: "all" },
      ...TICKET_CATEGORIES.map((category) => ({
        label: category,
        value: category,
      })),
    ],
    []
  );

  const filteredParticipants = useMemo(() => {
    const query = search.trim().toLowerCase();

    return DEMO_PARTICIPANTS.filter((participant) => {
      if (eventFilter !== "all" && participant.eventId !== eventFilter) {
        return false;
      }
      if (
        ticketFilter !== "all" &&
        participant.ticketCategory !== (ticketFilter as TicketCategory)
      ) {
        return false;
      }
      if (
        statusFilter !== "all" &&
        participant.status !== (statusFilter as RegistrationStatus)
      ) {
        return false;
      }
      if (!query) {
        return true;
      }

      return (
        participant.name.toLowerCase().includes(query) ||
        participant.email.toLowerCase().includes(query) ||
        participant.company.toLowerCase().includes(query) ||
        participant.passSerial.toLowerCase().includes(query) ||
        participant.eventTitle.toLowerCase().includes(query)
      );
    });
  }, [search, eventFilter, ticketFilter, statusFilter]);

  const summary = useMemo(() => {
    const confirmed = filteredParticipants.filter(
      (p) => p.status === "confirmed"
    ).length;
    const checkedIn = filteredParticipants.filter(
      (p) => p.status === "checked_in"
    ).length;
    const waitlisted = filteredParticipants.filter(
      (p) => p.status === "waitlisted"
    ).length;

    return {
      total: filteredParticipants.length,
      confirmed,
      checkedIn,
      waitlisted,
    };
  }, [filteredParticipants]);

  const resetFilters = () => {
    setSearch("");
    setEventFilter("all");
    setTicketFilter("all");
    setStatusFilter("all");
  };

  const hasActiveFilters =
    search.trim().length > 0 ||
    eventFilter !== "all" ||
    ticketFilter !== "all" ||
    statusFilter !== "all";

  return (
    <PageContainer className="space-y-6">
      <PageHeading
        animateTitle
        eyebrow="Attendee Operations"
        meta={
          <Badge variant="muted" className="text-[11px] tabular-nums">
            Demo Roster · {DEMO_PARTICIPANTS.length} Records
          </Badge>
        }
        title="Participants"
        description="Search registered attendees, inspect ticket categories, and filter by event or check-in status."
      />

      {/* Unified Summary Ledger */}
      <div className="grid grid-cols-2 divide-x divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-surface shadow-[var(--shadow-xs)] lg:grid-cols-4 lg:divide-y-0">
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Matching Records</span>
            <Users className="h-3.5 w-3.5 text-ink-900" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-ink-900 tabular-nums">
            {summary.total}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Confirmed</span>
            <span className="h-2 w-2 rounded-full bg-cobalt-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-ink-900 tabular-nums">
            {summary.confirmed}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Checked In</span>
            <UserCheck className="h-3.5 w-3.5 text-[var(--status-success-text)]" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-ink-900 tabular-nums">
            {summary.checkedIn}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Waitlisted</span>
            <Clock className="h-3.5 w-3.5 text-coral-500" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-ink-900 tabular-nums">
            {summary.waitlisted}
          </p>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-surface p-3.5 shadow-[var(--shadow-xs)] md:grid-cols-2 xl:grid-cols-12">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name, email, company, or pass ID..."
          ariaLabel="Search participants"
          className="xl:col-span-3"
        />

        <FilterSelect
          label="Event"
          value={eventFilter}
          onChange={setEventFilter}
          options={eventOptions}
          className="w-full xl:col-span-3"
        />

        <FilterSelect
          label="Ticket"
          value={ticketFilter}
          onChange={setTicketFilter}
          options={ticketOptions}
          className="w-full xl:col-span-3"
        />

        <FilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={STATUS_OPTIONS}
          className="w-full xl:col-span-3"
        />
      </div>

      {hasActiveFilters && (
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            Showing{" "}
            <strong className="font-semibold text-ink-900 tabular-nums">
              {filteredParticipants.length}
            </strong>{" "}
            of{" "}
            <strong className="font-semibold text-ink-900 tabular-nums">
              {DEMO_PARTICIPANTS.length}
            </strong>{" "}
            participants
          </span>
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Clear filters
          </Button>
        </div>
      )}

      {/* Table */}
      <MotionFadeIn>
        <DataTable
          columns={PARTICIPANT_COLUMNS}
          data={filteredParticipants}
          rowKey={(row) => row.id}
          caption="Participant registrations directory"
          minWidthClassName="min-w-[780px]"
          emptyState={
            <EmptyState
              icon={UserRoundX}
              title="No matching participants"
              description="No attendee records match the selected event, ticket category, or search term."
              actionLabel="Reset filters"
              onAction={resetFilters}
            />
          }
        />
      </MotionFadeIn>
    </PageContainer>
  );
}
