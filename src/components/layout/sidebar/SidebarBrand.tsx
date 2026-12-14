"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { BRAND } from "@/constants/brand";
import { MOTION_TRANSITION } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface SidebarBrandProps {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  showWindowDots?: boolean;
}

export function SidebarBrand({
  collapsed,
  onToggleCollapse,
  onNavigate,
  showWindowDots = true,
}: SidebarBrandProps) {
  return (
    <div className="relative z-10 px-4 pt-3.5 pb-2">
      {/* Subtle macOS-inspired top window bar + collapse button */}
      <div
        className={cn(
          "mb-3 flex items-center",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        {!collapsed && showWindowDots && (
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C85C46]/90 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#D5A64E]/90 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#4F8A6B]/90 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]" />
          </div>
        )}

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="niprix-glass-surface inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#BEB9B0] hover:text-[#F8D897] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7BD70]/60"
          >
            {collapsed ? (
              <ChevronsRight className="h-4 w-4" />
            ) : (
              <ChevronsLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Official NIPRIX Logo & Wordmark */}
      <Link
        href="/"
        onClick={onNavigate}
        aria-label="NIPRIX Event Management public homepage"
        className={cn(
          "group flex items-center rounded-xl transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7BD70]/60",
          collapsed ? "justify-center py-1" : "gap-3 px-1 py-0.5"
        )}
      >
        <span
          className={cn(
            "relative flex shrink-0 items-center justify-center rounded-xl border border-[rgba(245,204,131,0.3)] bg-[#141310]/95 shadow-[0_8px_22px_-8px_rgba(213,166,78,0.35),inset_0_1px_0_rgba(255,255,255,0.14)] transition-transform duration-200 group-hover:scale-[1.03]",
            collapsed ? "h-10 w-10 p-1.5" : "h-10 w-10 p-1.5"
          )}
        >
          <Image
            src="/brand/niprix-logo.png"
            alt="NIPRIX logo"
            width={28}
            height={28}
            className="h-full w-full object-contain"
            priority
          />
        </span>

        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.span
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={MOTION_TRANSITION.snappy}
              className="flex min-w-0 flex-col gap-0.5 overflow-hidden leading-none"
            >
              <span className="font-display text-[19px] font-semibold tracking-[0.04em] text-[#F8F5EE]">
                {BRAND.shortName}
              </span>
              <span className="text-[9.5px] font-medium uppercase tracking-[0.2em] text-[#D5A64E]">
                EVENT MANAGEMENT
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </Link>
    </div>
  );
}
