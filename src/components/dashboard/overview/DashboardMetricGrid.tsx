"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "framer-motion";
import {
  CalendarDays,
  Layers,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import type { DashboardMetric } from "@/types/dashboard";

export type OverviewMetricTone = "gold" | "cobalt" | "violet" | "rose";

export interface OverviewMetricItem extends DashboardMetric {
  tone: OverviewMetricTone;
  iconKey: "calendar" | "bolt" | "users" | "layers";
}

const ICON_MAP: Record<OverviewMetricItem["iconKey"], LucideIcon> = {
  calendar: CalendarDays,
  bolt: Zap,
  users: Users,
  layers: Layers,
};

const TONE_STYLES: Record<
  OverviewMetricTone,
  {
    iconBox: string;
    iconColor: string;
    dot: string;
    waveStart: string;
    waveEnd: string;
  }
> = {
  gold: {
    iconBox: "bg-[#FBF0D9] border-[#E7CF9D]/70",
    iconColor: "text-[#9A7230]",
    dot: "bg-[#A87C32]",
    waveStart: "rgba(229, 185, 105, 0.28)",
    waveEnd: "rgba(229, 185, 105, 0.03)",
  },
  cobalt: {
    iconBox: "bg-[#EDF2FD] border-[#C9D8FA]/80",
    iconColor: "text-[#3562D5]",
    dot: "bg-[#3562D5]",
    waveStart: "rgba(92, 134, 232, 0.22)",
    waveEnd: "rgba(92, 134, 232, 0.02)",
  },
  violet: {
    iconBox: "bg-[#F2EEFC] border-[#DDD2F7]/80",
    iconColor: "text-[#7A54C7]",
    dot: "bg-[#7A54C7]",
    waveStart: "rgba(146, 114, 218, 0.22)",
    waveEnd: "rgba(146, 114, 218, 0.02)",
  },
  rose: {
    iconBox: "bg-[#FCEEEF] border-[#F6CED5]/80",
    iconColor: "text-[#D4486A]",
    dot: "bg-[#D4486A]",
    waveStart: "rgba(224, 114, 126, 0.22)",
    waveEnd: "rgba(224, 114, 126, 0.02)",
  },
};

interface DashboardMetricGridProps {
  metrics: OverviewMetricItem[];
  className?: string;
}

export function DashboardMetricGrid({
  metrics,
  className,
}: DashboardMetricGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useGSAP(
    () => {
      if (shouldReduceMotion || !gridRef.current) {
        return;
      }

      gsap.from("[data-metric-card]", {
        y: 14,
        opacity: 0,
        duration: 0.44,
        stagger: 0.06,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: gridRef, dependencies: [shouldReduceMotion] }
  );

  return (
    <div
      ref={gridRef}
      className={cn("grid h-full grid-cols-1 gap-4 sm:grid-cols-2", className)}
    >
      {metrics.map((metric) => {
        const Icon = ICON_MAP[metric.iconKey];
        const styles = TONE_STYLES[metric.tone];
        const gradientId = `metric-wave-${metric.id}`;

        return (
          <article
            key={metric.id}
            data-metric-card
            className="group relative flex min-h-[126px] flex-col justify-between overflow-hidden rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] p-4.5 shadow-[0_1px_3px_rgba(36,32,25,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C9A66B]/45 hover:shadow-[0_10px_24px_-12px_rgba(36,32,25,0.14)]"
          >
            {/* Subtle atmospheric pastel wave */}
            <svg
              aria-hidden="true"
              viewBox="0 0 260 120"
              preserveAspectRatio="none"
              className="pointer-events-none absolute right-0 bottom-0 h-24 w-44 opacity-95 transition-transform duration-500 group-hover:scale-105"
            >
              <defs>
                <linearGradient
                  id={gradientId}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor={styles.waveStart} />
                  <stop offset="100%" stopColor={styles.waveEnd} />
                </linearGradient>
              </defs>
              <path
                d="M 40 120 C 90 95, 118 42, 186 38 C 224 36, 245 18, 260 4 L 260 120 Z"
                fill={`url(#${gradientId})`}
              />
              <path
                d="M 92 120 C 138 102, 165 65, 214 60 C 238 58, 250 48, 260 36"
                fill="none"
                stroke={styles.waveStart}
                strokeWidth="1.2"
              />
            </svg>

            {/* Top row */}
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                    styles.iconBox
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5", styles.iconColor)} />
                </span>
                <span className="truncate text-[13px] font-medium text-[#2A2D36]">
                  {metric.label}
                </span>
              </div>

              <span
                aria-hidden="true"
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full ring-2 ring-[#FFFEFB]",
                  styles.dot
                )}
              />
            </div>

            {/* Value + Divider + Helper */}
            <div className="relative z-10 mt-3">
              <p className="font-display text-[2rem] leading-none font-bold tracking-[-0.03em] text-[#15181F] tabular-nums">
                {metric.value}
              </p>

              {metric.helper && (
                <div className="mt-3 border-t border-[rgba(36,32,25,0.07)] pt-2">
                  <p className="truncate text-[11.5px] font-normal text-[var(--overview-text-secondary)]">
                    {metric.helper}
                  </p>
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
