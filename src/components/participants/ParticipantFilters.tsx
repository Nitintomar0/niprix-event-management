"use client";

import { RotateCcw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/common/SearchInput";
import { FilterSelect, type FilterOption } from "@/components/common/FilterSelect";
import type {
  ParticipantFilterOption,
  ParticipantSortOption,
  ParticipantStatusFilter,
} from "@/types/participants";

const STATUS_FILTER_OPTIONS: FilterOption[] = [
  { label: "All Statuses", value: "all" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Pending", value: "pending" },
  { label: "Checked In", value: "checked_in" },
  { label: "Waitlisted", value: "waitlisted" },
  { label: "Cancelled", value: "cancelled" },
];

const SORT_FILTER_OPTIONS: FilterOption[] = [
  { label: "Newest First", value: "newest" },
  { label: "Oldest First", value: "oldest" },
  { label: "Participant Name (A–Z)", value: "name_asc" },
  { label: "Registration ID (A–Z)", value: "code_asc" },
];

interface ParticipantFiltersProps {
  scope: "organization" | "event";
  timezoneContext: string;
  searchValue: string;
  eventId: string;
  ticketCategoryId: string;
  status: ParticipantStatusFilter;
  startDate: string;
  endDate: string;
  sort: ParticipantSortOption;
  eventOptions: ParticipantFilterOption[];
  ticketOptions: ParticipantFilterOption[];
  hasActiveFilters: boolean;
  onSearchChange: (value: string) => void;
  onFilterChange: (patch: {
    eventId?: string;
    ticketCategoryId?: string;
    status?: ParticipantStatusFilter;
    startDate?: string;
    endDate?: string;
    sort?: ParticipantSortOption;
  }) => void;
  onResetFilters: () => void;
}

export function ParticipantFilters({
  scope,
  timezoneContext,
  searchValue,
  eventId,
  ticketCategoryId,
  status,
  startDate,
  endDate,
  sort,
  eventOptions,
  ticketOptions,
  hasActiveFilters,
  onSearchChange,
  onFilterChange,
  onResetFilters,
}: ParticipantFiltersProps) {
  return (
    <Card className="border-[var(--border-subtle)] bg-surface p-4 sm:p-5 space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex-1 min-w-0">
          <SearchInput
            value={searchValue}
            onChange={onSearchChange}
            placeholder="Search by participant name, email, phone, or Registration ID..."
            ariaLabel="Search participants"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {scope === "organization" && (
            <FilterSelect
              label="Event"
              value={eventId}
              onChange={(val) =>
                onFilterChange({ eventId: val, ticketCategoryId: "all" })
              }
              options={eventOptions}
              className="w-full sm:w-auto sm:min-w-[190px]"
            />
          )}

          <FilterSelect
            label="Ticket"
            value={ticketCategoryId}
            onChange={(val) => onFilterChange({ ticketCategoryId: val })}
            options={ticketOptions}
            className="w-full sm:w-auto sm:min-w-[180px]"
          />

          <FilterSelect
            label="Status"
            value={status}
            onChange={(val) =>
              onFilterChange({ status: val as ParticipantStatusFilter })
            }
            options={STATUS_FILTER_OPTIONS}
            className="w-full sm:w-auto sm:min-w-[155px]"
          />

          <FilterSelect
            label="Sort"
            value={sort}
            onChange={(val) =>
              onFilterChange({ sort: val as ParticipantSortOption })
            }
            options={SORT_FILTER_OPTIONS}
            className="w-full sm:w-auto sm:min-w-[175px]"
          />
        </div>
      </div>

      {/* Date Range Row */}
      <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          <div className="space-y-1">
            <label
              htmlFor="participants-date-from"
              className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]"
            >
              Registered From ({timezoneContext})
            </label>
            <input
              id="participants-date-from"
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => onFilterChange({ startDate: e.target.value })}
              className="flex h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-surface px-3 text-xs text-ink-900 focus:border-cobalt-600 focus:outline-none focus:ring-2 focus:ring-cobalt-600/20"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="participants-date-to"
              className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]"
            >
              Registered To ({timezoneContext})
            </label>
            <input
              id="participants-date-to"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => onFilterChange({ endDate: e.target.value })}
              className="flex h-9 w-full rounded-[10px] border border-[var(--border-default)] bg-surface px-3 text-xs text-ink-900 focus:border-cobalt-600 focus:outline-none focus:ring-2 focus:ring-cobalt-600/20"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onResetFilters}
            className="self-start sm:self-end text-xs text-[var(--text-secondary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </Button>
        )}
      </div>
    </Card>
  );
}
