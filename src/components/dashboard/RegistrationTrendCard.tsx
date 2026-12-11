"use client";

import { useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { RegistrationTrendSummary } from "@/lib/dashboard/trends";
import { cn } from "@/lib/utils";

interface RegistrationTrendCardProps {
  trend: RegistrationTrendSummary;
}

export function RegistrationTrendCard({ trend }: RegistrationTrendCardProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const maxBar = Math.max(1, trend.peakCount);

  const hoveredDay =
    trend.days.find((d) => d.dateKey === hoveredKey) ??
    trend.days[trend.days.length - 1] ??
    null;

  return (
    <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cobalt-100 bg-cobalt-50 text-cobalt-700">
              <BarChart3 className="h-3.5 w-3.5" />
            </span>
            <h2 className="font-display text-base font-semibold text-ink-900">
              Registration Velocity (Last {trend.days.length} Days)
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Daily non-cancelled attendee sign-ups across your organization (
            {trend.timezone}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-ivory-soft px-3 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              14-Day Total
            </span>
            <p className="font-display text-base font-semibold text-ink-900 tabular-nums">
              {trend.totalInWindow.toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-ivory-soft px-3 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Peak Day
            </span>
            <p className="font-display text-base font-semibold text-ink-900 tabular-nums">
              {trend.peakCount > 0 && trend.peakLabel
                ? `${trend.peakCount.toLocaleString()} (${trend.peakLabel})`
                : "0"}
            </p>
          </div>
        </div>
      </div>

      {trend.totalInWindow === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-default)] bg-ivory-soft/50 px-5 py-10 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-surface text-ink-900">
            <TrendingUp className="h-4 w-4" />
          </span>
          <p className="mt-3 font-display text-sm font-semibold text-ink-900">
            No recent registrations recorded
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
            Once attendees register for your published events over the trailing 14
            days, daily registration volume will render here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {hoveredDay && (
            <div className="flex items-center justify-between rounded-lg bg-surface-muted/60 px-3 py-1.5 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                {hoveredDay.label} ({hoveredDay.dateKey})
              </span>
              <span className="font-semibold text-ink-900 tabular-nums">
                {hoveredDay.count.toLocaleString()}{" "}
                {hoveredDay.count === 1 ? "registration" : "registrations"}
              </span>
            </div>
          )}

          {/* Responsive Bar Chart Grid */}
          <div
            role="img"
            aria-label={`Daily registrations bar chart over the last ${trend.days.length} days, totaling ${trend.totalInWindow}`}
            className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/45 px-3 pt-5 pb-3 sm:px-4"
          >
            <div
              className="grid items-end gap-1.5 sm:gap-2"
              style={{
                gridTemplateColumns: `repeat(${trend.days.length}, minmax(0, 1fr))`,
                height: "152px",
              }}
            >
              {trend.days.map((day) => {
                const heightPct =
                  day.count > 0 ? Math.max(8, Math.round((day.count / maxBar) * 100)) : 2;
                const isActive = hoveredKey === day.dateKey;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onMouseEnter={() => setHoveredKey(day.dateKey)}
                    onFocus={() => setHoveredKey(day.dateKey)}
                    onMouseLeave={() => setHoveredKey(null)}
                    aria-label={`${day.label}: ${day.count} registrations`}
                    className="group flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none cursor-pointer"
                  >
                    <span
                      className={cn(
                        "w-full rounded-t-md transition-all duration-200",
                        day.count > 0
                          ? isActive
                            ? "bg-navy-900"
                            : "bg-cobalt-600 group-hover:bg-cobalt-700"
                          : "bg-[var(--border-default)]/55"
                      )}
                      style={{ height: `${heightPct}%` }}
                    />
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
              <span>{trend.days[0]?.label}</span>
              <span>{trend.days[Math.floor(trend.days.length / 2)]?.label}</span>
              <span>{trend.days[trend.days.length - 1]?.label}</span>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
