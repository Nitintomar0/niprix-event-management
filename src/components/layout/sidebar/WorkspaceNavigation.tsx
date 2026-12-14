"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGroup } from "framer-motion";
import {
  CalendarDays,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";
import { DASHBOARD_NAV_ITEMS } from "@/constants/dashboard";
import { LiquidActiveIndicator } from "@/components/layout/sidebar/LiquidActiveIndicator";
import { cn } from "@/lib/utils";

const NAV_ICON_MAP = {
  overview: LayoutDashboard,
  events: CalendarDays,
  participants: Users,
  settings: Settings,
} as const;

interface WorkspaceNavigationProps {
  collapsed: boolean;
  layoutGroupId: string;
  onNavigate?: () => void;
}

export function WorkspaceNavigation({
  collapsed,
  layoutGroupId,
  onNavigate,
}: WorkspaceNavigationProps) {
  const pathname = usePathname();

  const isRouteActive = (href: string) => {
    if (href === "/dashboard") {
      return pathname === "/dashboard";
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="relative z-10 px-4 pt-6">
      {!collapsed && (
        <p className="px-2 pb-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#88847D]">
          Workspace
        </p>
      )}

      <LayoutGroup id={layoutGroupId}>
        <nav aria-label="Workspace navigation" className="space-y-1.5">
          {DASHBOARD_NAV_ITEMS.map((item) => {
            const Icon = NAV_ICON_MAP[item.id];
            const active = isRouteActive(item.href);

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "group relative flex min-h-[44px] items-center rounded-xl text-[14px] font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7BD70]/65 active:scale-[0.985]",
                  collapsed ? "justify-center px-2" : "gap-3 px-3.5",
                  active
                    ? "text-[#F8F5EE]"
                    : "text-[#BEB9B0] hover:bg-[rgba(255,246,229,0.055)] hover:text-[#F8F5EE]"
                )}
              >
                {active && (
                  <LiquidActiveIndicator layoutId={`${layoutGroupId}-pill`} />
                )}

                {!active && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl border border-transparent transition-colors duration-200 group-hover:border-[rgba(245,204,131,0.18)]"
                  />
                )}

                <Icon
                  className={cn(
                    "relative z-10 h-[18px] w-[18px] shrink-0 transition-all duration-200",
                    active
                      ? "text-[#F8D897] drop-shadow-[0_0_8px_rgba(248,216,151,0.45)]"
                      : "text-[#88847D] group-hover:translate-x-0.5 group-hover:text-[#E7BD70]"
                  )}
                  strokeWidth={1.8}
                />

                {!collapsed && (
                  <span className="relative z-10 truncate">{item.label}</span>
                )}

                {/* Accessible dark-glass tooltip when sidebar is collapsed */}
                {collapsed && (
                  <span
                    role="tooltip"
                    className="niprix-glass-popover pointer-events-none invisible absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#F8F5EE] opacity-0 transition-all duration-150 group-hover:visible group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:visible group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                  >
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </LayoutGroup>
    </div>
  );
}
