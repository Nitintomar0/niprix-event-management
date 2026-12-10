"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { REGISTRATION_ACTIVITY_DATA } from "@/constants/dashboard";
import { MOTION_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { ActivityRange } from "@/types/dashboard";

const RANGES: ActivityRange[] = ["7D", "30D", "90D"];

export function RegistrationActivityCard() {
  const [range, setRange] = useState<ActivityRange>("7D");
  const points = REGISTRATION_ACTIVITY_DATA[range];

  const maxValue = Math.max(
    ...points.map((point) => point.registrations),
    1
  );
  const totalRegistrations = points.reduce(
    (sum, item) => sum + item.registrations,
    0
  );
  const totalCheckIns = points.reduce((sum, item) => sum + item.checkIns, 0);

  return (
    <Card className="flex h-full flex-col justify-between border-[var(--border-subtle)] bg-surface p-5 sm:p-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold text-ink-900">
                Registration Activity
              </h2>
              <Badge variant="muted" className="text-[10px]">
                Demo Telemetry
              </Badge>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Confirmed passes vs. venue check-ins across active programs.
            </p>
          </div>

          <div
            role="group"
            aria-label="Activity timeframe"
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-surface-muted/70 p-0.5"
          >
            {RANGES.map((option) => {
              const active = option === range;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRange(option)}
                  aria-pressed={active}
                  className={cn(
                    "relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors tabular-nums cursor-pointer",
                    active
                      ? "bg-surface text-ink-900 shadow-[var(--shadow-xs)]"
                      : "text-[var(--text-muted)] hover:text-ink-900"
                  )}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary Numbers */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-ivory-soft p-3.5">
          <div>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <span className="h-2 w-2 rounded-xs bg-ink-900" />
              Registrations ({range})
            </span>
            <p className="mt-1 font-display text-xl font-semibold text-ink-900 tabular-nums">
              {totalRegistrations.toLocaleString()}
            </p>
          </div>
          <div>
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
              <span className="h-2 w-2 rounded-xs bg-cobalt-600" />
              Check-Ins ({range})
            </span>
            <p className="mt-1 font-display text-xl font-semibold text-ink-900 tabular-nums">
              {totalCheckIns.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Lightweight Architectural Bar Chart */}
      <div className="mt-6">
        <div className="relative flex h-44 items-end justify-between gap-2 border-b border-[var(--border-subtle)] pb-2 sm:gap-3">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 bottom-2 flex flex-col justify-between"
          >
            <div className="border-t border-dashed border-[var(--border-subtle)]" />
            <div className="border-t border-dashed border-[var(--border-subtle)]" />
            <div className="border-t border-dashed border-[var(--border-subtle)]" />
          </div>

          {points.map((point) => {
            const regHeight = Math.max(
              10,
              Math.round((point.registrations / maxValue) * 100)
            );
            const checkInHeight = Math.max(
              6,
              Math.round((point.checkIns / maxValue) * 100)
            );

            return (
              <div
                key={`${range}-${point.label}`}
                className="relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-1.5"
              >
                <div className="flex h-full w-full max-w-[38px] items-end justify-center gap-1">
                  <motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={MOTION_TRANSITION.smooth}
                    style={{
                      height: `${regHeight}%`,
                      transformOrigin: "bottom",
                    }}
                    title={`${point.label}: ${point.registrations} registrations`}
                    className="w-1/2 rounded-t-[4px] bg-ink-900"
                  />
                  <motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={MOTION_TRANSITION.smooth}
                    style={{
                      height: `${checkInHeight}%`,
                      transformOrigin: "bottom",
                    }}
                    title={`${point.label}: ${point.checkIns} check-ins`}
                    className="w-1/2 rounded-t-[4px] bg-cobalt-600"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 sm:gap-3">
          {points.map((point) => (
            <span
              key={`lbl-${range}-${point.label}`}
              className="flex-1 text-center text-[11px] font-medium text-[var(--text-muted)] tabular-nums"
            >
              {point.label}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}
