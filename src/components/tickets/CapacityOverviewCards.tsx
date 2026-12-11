"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Armchair,
  CheckCircle2,
  Layers,
  Ticket,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import type { EventCapacitySnapshot } from "@/types/tickets";

interface CapacityOverviewCardsProps {
  eventId: string;
  snapshot: EventCapacitySnapshot;
}

export function CapacityOverviewCards({
  eventId,
  snapshot,
}: CapacityOverviewCardsProps) {
  const occupiedPercent = snapshot.occupancyPercent;
  const allocatedPercent = snapshot.allocationPercent;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-[var(--border-subtle)] bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Event Max Capacity
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 tabular-nums">
                {snapshot.maxCapacity.toLocaleString()}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt-700 border border-cobalt-100">
              <Armchair className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            Event ceiling configured in{" "}
            <Link
              href={`/dashboard/events/${eventId}/edit`}
              className="font-medium text-cobalt-700 underline underline-offset-2 hover:text-cobalt-800"
            >
              Event Settings
            </Link>
            .
          </p>
        </Card>

        <Card className="border-[var(--border-subtle)] bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Allocated Active Seats
              </p>
              <p
                className={`mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums ${
                  snapshot.isOverAllocated
                    ? "text-[var(--status-error-text)]"
                    : "text-ink-900"
                }`}
              >
                {snapshot.totalAllocatedActive.toLocaleString()}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-ink-800 border border-[var(--border-subtle)]">
              <Layers className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            {snapshot.isOverAllocated ? (
              <span className="font-medium text-[var(--status-error-text)]">
                Exceeds ceiling by{" "}
                {(
                  snapshot.totalAllocatedActive - snapshot.maxCapacity
                ).toLocaleString()}
              </span>
            ) : (
              <>
                <span className="font-medium text-ink-900 tabular-nums">
                  {snapshot.unallocatedCapacity.toLocaleString()}
                </span>{" "}
                unallocated capacity left
              </>
            )}
          </p>
        </Card>

        <Card className="border-[var(--border-subtle)] bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Occupied Registrations
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 tabular-nums">
                {snapshot.occupiedCapacity.toLocaleString()}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-coral-50 text-coral-600 border border-coral-200/70">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            Pending, confirmed, checked-in &amp; waitlisted (cancelled excluded).
          </p>
        </Card>

        <Card className="border-[var(--border-subtle)] bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Event Remaining Seats
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 tabular-nums">
                {snapshot.remainingCapacity.toLocaleString()}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--status-success-bg)] text-[var(--status-success-text)] border border-[var(--status-success-border)]">
              <Ticket className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            Individual pass availability is always bounded by this limit.
          </p>
        </Card>
      </div>

      {/* Allocation & Utilization Meter */}
      <Card className="border-[var(--border-subtle)] bg-surface p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-ink-900">
              Capacity Allocation &amp; Utilization
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Sum of active ticket category quantities cannot exceed{" "}
              <strong className="font-semibold text-ink-900 tabular-nums">
                {snapshot.maxCapacity.toLocaleString()}
              </strong>{" "}
              event seats.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-ink-900" />
              Occupied ({occupiedPercent}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-cobalt-500" />
              Allocated ({allocatedPercent}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-surface-muted border border-[var(--border-default)]" />
              Unallocated ({Math.max(0, 100 - allocatedPercent)}%)
            </span>
          </div>
        </div>

        <div className="mt-3.5 h-3 w-full overflow-hidden rounded-full bg-surface-muted border border-[var(--border-subtle)] relative">
          <div
            className={`absolute inset-y-0 left-0 rounded-full transition-all duration-300 ${
              snapshot.isOverAllocated ? "bg-coral-500" : "bg-cobalt-500/80"
            }`}
            style={{ width: `${allocatedPercent}%` }}
          />
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-ink-900 transition-all duration-300"
            style={{ width: `${occupiedPercent}%` }}
          />
        </div>

        {snapshot.isOverAllocated ? (
          <div
            role="alert"
            className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--status-error-text)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Active ticket allocations total{" "}
              <strong className="font-semibold tabular-nums">
                {snapshot.totalAllocatedActive.toLocaleString()}
              </strong>
              , which exceeds the event capacity of{" "}
              <strong className="font-semibold tabular-nums">
                {snapshot.maxCapacity.toLocaleString()}
              </strong>
              . Reduce category quantities, disable a category, or raise Maximum
              Event Capacity before saving.
            </span>
          </div>
        ) : (
          <div className="mt-3.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--status-success-text)]" />
            <span>
              All active ticket allocations fit within the event&apos;s maximum
              capacity.
            </span>
          </div>
        )}
      </Card>
    </div>
  );
}
