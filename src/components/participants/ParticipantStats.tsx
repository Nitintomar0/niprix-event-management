"use client";

import {
  Armchair,
  CalendarCheck,
  CheckCircle2,
  Layers,
  Ticket,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/EmptyState";
import { RegistrationTrendCard } from "@/components/dashboard/RegistrationTrendCard";
import { RegistrationWindowBadge } from "@/components/tickets/TicketAvailabilityBadge";
import type {
  EventParticipantsAnalytics,
  OrganizationParticipantsSummary,
} from "@/types/participants";

export function OrganizationParticipantStats({
  summary,
}: {
  summary: OrganizationParticipantsSummary;
}) {
  const cards = [
    {
      label: "Total Registrations",
      value: summary.totalRegistrations,
      helper: `${summary.occupiedRegistrations.toLocaleString()} occupying capacity (non-cancelled)`,
      Icon: Users,
      tone: "bg-cobalt-50 text-cobalt-700 border-cobalt-100",
    },
    {
      label: "Confirmed Attendees",
      value: summary.confirmedRegistrations,
      helper: "Registrations with status Confirmed",
      Icon: UserCheck,
      tone:
        "bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]",
    },
    {
      label: "Cancelled",
      value: summary.cancelledRegistrations,
      helper: "Preserved in history; do not occupy seats",
      Icon: UserX,
      tone:
        "bg-[var(--status-error-bg)] text-[var(--status-error-text)] border-[var(--status-error-border)]",
    },
    {
      label: "Active Published Events",
      value: summary.activePublishedEvents,
      helper: `${summary.filteredCount.toLocaleString()} match active filters`,
      Icon: CalendarCheck,
      tone: "bg-ivory-soft text-ink-900 border-[var(--border-subtle)]",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((item) => {
        const Icon = item.Icon;
        return (
          <Card
            key={item.label}
            className="border-[var(--border-subtle)] bg-surface p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                  {item.label}
                </p>
                <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 tabular-nums">
                  {item.value.toLocaleString()}
                </p>
              </div>
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${item.tone}`}
              >
                <Icon className="h-5 w-5" />
              </span>
            </div>
            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              {item.helper}
            </p>
          </Card>
        );
      })}
    </div>
  );
}

export function EventParticipantAnalyticsSection({
  analytics,
}: {
  analytics: EventParticipantsAnalytics;
}) {
  const occupancyPct =
    analytics.maxCapacity > 0
      ? Math.min(
          100,
          Math.round(
            (analytics.occupiedRegistrations / analytics.maxCapacity) * 100
          )
        )
      : 0;

  return (
    <div className="space-y-5">
      {/* Top Event Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-[var(--border-subtle)] bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Total / Occupied
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 tabular-nums">
                {analytics.totalRegistrations.toLocaleString()}{" "}
                <span className="text-base font-normal text-[var(--text-muted)]">
                  ({analytics.occupiedRegistrations.toLocaleString()} seats)
                </span>
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cobalt-100 bg-cobalt-50 text-cobalt-700">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-secondary)] tabular-nums">
            Confirmed: {analytics.confirmedRegistrations.toLocaleString()} ·
            Cancelled: {analytics.cancelledRegistrations.toLocaleString()}
          </p>
        </Card>

        <Card className="border-[var(--border-subtle)] bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Capacity &amp; Remaining
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 tabular-nums">
                {analytics.remainingSeats.toLocaleString()}{" "}
                <span className="text-base font-normal text-[var(--text-muted)]">
                  / {analytics.maxCapacity.toLocaleString()}
                </span>
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-ivory-soft text-ink-900">
              <Armchair className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
              <span>Seat utilization</span>
              <span className="font-semibold text-ink-900">{occupancyPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-cobalt-600 transition-all"
                style={{ width: `${occupancyPct}%` }}
              />
            </div>
          </div>
        </Card>

        <Card className="border-[var(--border-subtle)] bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Ticket Categories
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 tabular-nums">
                {analytics.activeTicketCount}{" "}
                <span className="text-base font-normal text-[var(--text-muted)]">
                  active
                </span>
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-surface-muted text-ink-800">
              <Layers className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-secondary)] tabular-nums">
            {analytics.totalTicketCount} total category tier(s) including any
            archived tiers.
          </p>
        </Card>

        <Card className="border-[var(--border-subtle)] bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                Registration Availability
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant={analytics.registrationOpen ? "blue" : "muted"}
                  className="text-[11px]"
                >
                  {analytics.registrationOpen ? "Toggle Open" : "Toggle Closed"}
                </Badge>
                <RegistrationWindowBadge status={analytics.windowStatus} />
              </div>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            {analytics.windowLabel} · {analytics.remainingSeats.toLocaleString()}{" "}
            seat(s) left.
          </p>
        </Card>
      </div>

      {/* 14-Day Registrations-Over-Time Analytics */}
      <RegistrationTrendCard trend={analytics.dailyTrend} />

      {/* Ticket-Wise Analytics Breakdown */}
      <Card className="border-[var(--border-subtle)] bg-surface overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
          <h2 className="font-display text-base font-semibold text-ink-900">
            Ticket-Wise Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Occupied counts exclude cancelled registrations and respect event
            capacity limits.
          </p>
        </div>

        {analytics.ticketBreakdown.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Ticket}
              title="No ticket categories configured"
              description="Create free ticket tiers in Tickets & Capacity to track category-wise attendance."
            />
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-ivory-soft/60 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    <th className="py-3 pl-6 pr-3">Ticket Category</th>
                    <th className="py-3 px-3">Allocated</th>
                    <th className="py-3 px-3">Confirmed</th>
                    <th className="py-3 px-3">Occupied (Non-Cancelled)</th>
                    <th className="py-3 px-3">Cancelled</th>
                    <th className="py-3 px-3">Remaining</th>
                    <th className="py-3 pl-3 pr-6 text-right">Occupancy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {analytics.ticketBreakdown.map((row) => (
                    <tr
                      key={row.categoryId}
                      className={!row.isActive ? "bg-surface-muted/40" : ""}
                    >
                      <td className="py-3.5 pl-6 pr-3 font-medium text-ink-900">
                        <div className="flex items-center gap-2">
                          <span>{row.name}</span>
                          {!row.isActive && (
                            <Badge variant="muted" className="text-[10px]">
                              Inactive
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 tabular-nums text-[var(--text-secondary)]">
                        {row.allocatedQuantity.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-3 tabular-nums text-ink-900 font-medium">
                        {row.confirmedCount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-3 tabular-nums text-ink-900 font-semibold">
                        {row.occupiedCount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-3 tabular-nums text-[var(--text-muted)]">
                        {row.cancelledCount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-3 tabular-nums font-medium text-ink-900">
                        {row.remainingQuantity.toLocaleString()}
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-right">
                        <div className="inline-flex items-center gap-2.5">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className="h-full rounded-full bg-cobalt-600"
                              style={{ width: `${row.occupancyPercent}%` }}
                            />
                          </div>
                          <span className="w-9 text-xs font-semibold tabular-nums text-ink-900">
                            {row.occupancyPercent}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-[var(--border-subtle)] md:hidden">
              {analytics.ticketBreakdown.map((row) => (
                <div key={row.categoryId} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-ink-900">
                      {row.name}
                    </span>
                    <span className="text-xs font-semibold text-cobalt-700 tabular-nums">
                      {row.occupancyPercent}% used
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-[var(--text-secondary)] tabular-nums">
                    <span>
                      Occupied:{" "}
                      <strong className="text-ink-900">
                        {row.occupiedCount} / {row.allocatedQuantity}
                      </strong>
                    </span>
                    <span>
                      Remaining:{" "}
                      <strong className="text-ink-900">
                        {row.remainingQuantity}
                      </strong>
                    </span>
                    <span>Confirmed: {row.confirmedCount}</span>
                    <span>Cancelled: {row.cancelledCount}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
