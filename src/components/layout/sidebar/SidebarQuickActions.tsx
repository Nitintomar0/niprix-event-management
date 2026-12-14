"use client";

import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface SidebarQuickActionsProps {
  collapsed: boolean;
  onNavigate?: () => void;
}

export function SidebarQuickActions({
  collapsed,
  onNavigate,
}: SidebarQuickActionsProps) {
  return (
    <div className="relative z-10 px-4 pt-6">
      {!collapsed && (
        <p className="px-2 pb-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#88847D]">
          Quick Actions
        </p>
      )}

      <div className="space-y-2.5">
        {/* Primary Champagne Gold CTA -> /dashboard/events/new */}
        <Link
          href="/dashboard/events/new"
          onClick={onNavigate}
          aria-label="Create Event"
          title={collapsed ? "Create Event" : undefined}
          className={cn(
            "niprix-gold-action-btn group relative flex min-h-[44px] items-center rounded-xl text-[13.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8D897]",
            collapsed ? "justify-center px-2" : "gap-2.5 px-4"
          )}
        >
          <Plus className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:rotate-90" strokeWidth={2.2} />
          {!collapsed && <span className="truncate">Create Event</span>}

          {collapsed && (
            <span
              role="tooltip"
              className="niprix-glass-popover pointer-events-none invisible absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#F8F5EE] opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
            >
              Create Event
            </span>
          )}
        </Link>

        {/* Secondary Smoked Glass Action -> Real CSV Participants Export Endpoint */}
        <a
          href="/api/dashboard/participants/export"
          download
          aria-label="Export Participants CSV"
          title={collapsed ? "Export Participants CSV" : undefined}
          className={cn(
            "niprix-glass-secondary-btn group relative flex min-h-[42px] items-center rounded-xl text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7BD70]/65",
            collapsed ? "justify-center px-2" : "gap-2.5 px-4"
          )}
        >
          <Download
            className="h-4 w-4 shrink-0 text-[#BEB9B0] transition-colors group-hover:text-[#F8D897]"
            strokeWidth={1.8}
          />
          {!collapsed && <span className="truncate">Export Participants</span>}

          {collapsed && (
            <span
              role="tooltip"
              className="niprix-glass-popover pointer-events-none invisible absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#F8F5EE] opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
            >
              Export Participants CSV
            </span>
          )}
        </a>
      </div>
    </div>
  );
}
