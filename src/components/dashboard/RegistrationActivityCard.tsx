"use client";

import { motion } from "framer-motion";
import { Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { MOTION_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type {
  RegistrationStatus,
  RegistrationStatusBreakdown,
} from "@/types/dashboard";

const STATUS_BAR_CLASSES: Record<
  RegistrationStatus,
  { bar: string; dot: string }
> = {
  pending: {
    bar: "bg-ink-700",
    dot: "bg-ink-700",
  },
  confirmed: {
    bar: "bg-cobalt-600",
    dot: "bg-cobalt-600",
  },
  checked_in: {
    bar: "bg-[#157347]",
    dot: "bg-[#157347]",
  },
  waitlisted: {
    bar: "bg-coral-500",
    dot: "bg-coral-500",
  },
  cancelled: {
    bar: "bg-[#b42318]/75",
    dot: "bg-[#b42318]",
  },
};

interface RegistrationActivityCardProps {
  breakdown: RegistrationStatusBreakdown;
}

export function RegistrationActivityCard({
  breakdown,
}: RegistrationActivityCardProps) {
  const { total, activeTotal, items } = breakdown;

  return (
    <Card className="flex h-full flex-col justify-between border-[var(--border-subtle)] bg-surface p-5 sm:p-6">
      <div>
        <div>
          <h2 className="font-display text-base font-semibold text-ink-900">
            Registration Status Breakdown
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Live attendee distribution across all registration states for your
            organization.
          </p>
        </div>

        {/* Summary Numbers */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-ivory-soft p-3.5">
          <div>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <span className="h-2 w-2 rounded-xs bg-ink-900" />
              Active Pipeline
            </span>
            <p className="mt-1 font-display text-xl font-semibold text-ink-900 tabular-nums">
              {activeTotal.toLocaleString()}
            </p>
          </div>
          <div>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <span className="h-2 w-2 rounded-xs bg-cobalt-600" />
              All Records
            </span>
            <p className="mt-1 font-display text-xl font-semibold text-ink-900 tabular-nums">
              {total.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Live Status Distribution Bars or Empty State */}
      {total === 0 ? (
        <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-default)] bg-ivory-soft/50 px-5 py-10 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-surface text-ink-900">
            <Users className="h-4 w-4" />
          </span>
          <p className="mt-3 font-display text-sm font-semibold text-ink-900">
            No registrations yet
          </p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--text-secondary)]">
            Once visitors register for your published events, status counts and
            percentages will appear here.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-3.5">
          {items.map((item) => {
            const style = STATUS_BAR_CLASSES[item.status];
            const widthPercent = item.count > 0 ? Math.max(4, item.percentage) : 0;

            return (
              <div key={item.status} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-ink-900">
                    <span
                      aria-hidden="true"
                      className={cn("h-2 w-2 rounded-full", style.dot)}
                    />
                    {item.label}
                  </span>
                  <span className="font-semibold text-ink-900 tabular-nums">
                    {item.count.toLocaleString()}{" "}
                    <span className="font-normal text-[var(--text-muted)]">
                      ({item.percentage}%)
                    </span>
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={MOTION_TRANSITION.smooth}
                    style={{
                      width: `${widthPercent}%`,
                      transformOrigin: "left",
                    }}
                    className={cn("h-full rounded-full", style.bar)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
