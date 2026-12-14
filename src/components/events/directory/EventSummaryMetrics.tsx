"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "framer-motion";
import {
  Ban,
  CalendarDays,
  CheckCircle2,
  FileEdit,
  type LucideIcon,
} from "lucide-react";
import type { DirectoryStatusFilter } from "@/lib/events/directory-params";
import type { OrganizationEventStats } from "@/lib/events/queries";
import { gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";

interface EventSummaryMetricsProps {
  stats: OrganizationEventStats;
  activeStatus: DirectoryStatusFilter;
  onSelectStatus: (status: DirectoryStatusFilter) => void;
  className?: string;
}

interface SummaryCardConfig {
  id: DirectoryStatusFilter;
  label: string;
  value: number;
  helper: string;
  icon: LucideIcon;
  iconBox: string;
  iconColor: string;
  dot: string;
  waveStart: string;
  waveEnd: string;
}

export function EventSummaryMetrics({
  stats,
  activeStatus,
  onSelectStatus,
  className,
}: EventSummaryMetricsProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useGSAP(
    () => {
      if (shouldReduceMotion || !gridRef.current) {
        return;
      }

      gsap.from("[data-events-metric]", {
        y: 12,
        opacity: 0,
        duration: 0.4,
        stagger: 0.05,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: gridRef, dependencies: [shouldReduceMotion] }
  );

  const items: SummaryCardConfig[] = [
    {
      id: "all",
      label: "Total Events",
      value: stats.total,
      helper: "All organization programs",
      icon: CalendarDays,
      iconBox: "bg-[#FBF0D9] border-[#E7CF9D]/70",
      iconColor: "text-[#9A7230]",
      dot: "bg-[#A87C32]",
      waveStart: "rgba(229, 185, 105, 0.25)",
      waveEnd: "rgba(229, 185, 105, 0.02)",
    },
    {
      id: "published",
      label: "Published",
      value: stats.published,
      helper: "Live on public pages",
      icon: CheckCircle2,
      iconBox: "bg-[#EAF6EF] border-[#BBE2CA]/80",
      iconColor: "text-[#166E43]",
      dot: "bg-[#166E43]",
      waveStart: "rgba(38, 138, 88, 0.16)",
      waveEnd: "rgba(38, 138, 88, 0.02)",
    },
    {
      id: "draft",
      label: "Drafts",
      value: stats.draft,
      helper: "Private & in preparation",
      icon: FileEdit,
      iconBox: "bg-[#EEF2FD] border-[#C9D8FA]/80",
      iconColor: "text-[#3562D5]",
      dot: "bg-[#3562D5]",
      waveStart: "rgba(92, 134, 232, 0.16)",
      waveEnd: "rgba(92, 134, 232, 0.02)",
    },
    {
      id: "cancelled",
      label: "Cancelled",
      value: stats.cancelled,
      helper: "Preserved records",
      icon: Ban,
      iconBox: "bg-[#FCEEEF] border-[#F6CED5]/80",
      iconColor: "text-[#C5415E]",
      dot: "bg-[#C5415E]",
      waveStart: "rgba(214, 96, 118, 0.16)",
      waveEnd: "rgba(214, 96, 118, 0.02)",
    },
  ];

  return (
    <div
      ref={gridRef}
      className={cn("grid grid-cols-2 gap-3.5 lg:grid-cols-4", className)}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isSelected = activeStatus === item.id;
        const gradientId = `events-metric-wave-${item.id}`;

        return (
          <button
            key={item.id}
            type="button"
            data-events-metric
            onClick={() => onSelectStatus(item.id)}
            aria-pressed={isSelected}
            className={cn(
              "group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-[var(--overview-card-bg)] p-4 text-left shadow-[0_1px_3px_rgba(36,32,25,0.04)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-12px_rgba(36,32,25,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D3A451] cursor-pointer",
              isSelected
                ? "border-[#C99A45]/70 ring-1 ring-[#D3A451]/30"
                : "border-[var(--overview-divider)] hover:border-[#C9A66B]/45"
            )}
          >
            {/* Subtle bottom-right atmospheric wave */}
            <svg
              aria-hidden="true"
              viewBox="0 0 220 96"
              preserveAspectRatio="none"
              className="pointer-events-none absolute right-0 bottom-0 h-20 w-36 opacity-90 transition-transform duration-500 group-hover:scale-105"
            >
              <defs>
                <linearGradient
                  id={gradientId}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor={item.waveStart} />
                  <stop offset="100%" stopColor={item.waveEnd} />
                </linearGradient>
              </defs>
              <path
                d="M 30 96 C 78 76, 108 32, 162 28 C 192 26, 208 14, 220 4 L 220 96 Z"
                fill={`url(#${gradientId})`}
              />
            </svg>

            <div className="relative z-10 flex w-full items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                    item.iconBox
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5", item.iconColor)} />
                </span>
                <span className="truncate text-xs font-medium text-[#2A2D36]">
                  {item.label}
                </span>
              </div>
              <span
                aria-hidden="true"
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full ring-2 ring-[#FFFEFB]",
                  item.dot
                )}
              />
            </div>

            <div className="relative z-10 mt-3">
              <p className="font-display text-[1.75rem] leading-none font-bold tracking-[-0.03em] text-[#15181F] tabular-nums sm:text-[1.9rem]">
                {item.value.toLocaleString()}
              </p>
              <p className="mt-2 truncate text-[11px] text-[var(--overview-text-secondary)]">
                {item.helper}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
