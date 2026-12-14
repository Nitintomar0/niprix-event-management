"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarDays,
  ChevronDown,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { MOTION_TRANSITION, MOTION_VARIANTS } from "@/lib/motion";
import { useDashboardAuth } from "@/providers/DashboardAuthProvider";
import { cn } from "@/lib/utils";

interface OrganizationSwitcherProps {
  collapsed: boolean;
  onNavigate?: () => void;
}

export function OrganizationSwitcher({
  collapsed,
  onNavigate,
}: OrganizationSwitcherProps) {
  const auth = useDashboardAuth();
  const [open, setOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const organizationName =
    auth?.organization.organizationName ?? "NIPRIX Organization";
  const organizationStatus = auth?.organization.status ?? "active";
  const organizationEmail = auth?.organization.email ?? "";
  const logoUrl = !logoFailed ? auth?.organization.logoUrl : null;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative z-30 px-4 pt-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${organizationName} workspace details`}
        title={collapsed ? organizationName : undefined}
        className={cn(
          "niprix-glass-surface group flex w-full cursor-pointer items-center rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7BD70]/60",
          collapsed ? "justify-center p-2" : "justify-between gap-2.5 px-3 py-2.5",
          open && "border-[rgba(245,204,131,0.42)] bg-[rgba(49,45,38,0.62)]"
        )}
      >
        <div
          className={cn(
            "flex min-w-0 items-center",
            collapsed ? "justify-center" : "gap-2.5"
          )}
        >
          {logoUrl ? (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[rgba(255,246,229,0.2)] bg-[#141310] p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl}
                alt={`${organizationName} logo`}
                onError={() => setLogoFailed(true)}
                className="h-full w-full object-contain"
              />
            </span>
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[rgba(245,204,131,0.3)] bg-[rgba(210,164,76,0.16)] text-[#E7BD70]">
              <Building2 className="h-4 w-4" />
            </span>
          )}

          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate font-display text-[13px] font-semibold leading-tight text-[#F8F5EE]">
                {organizationName}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] capitalize text-[#BEB9B0]">
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    organizationStatus === "active"
                      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]"
                      : "bg-[#D5A64E]"
                  )}
                />
                <span>{organizationStatus} Organization</span>
              </p>
            </div>
          )}
        </div>

        {!collapsed && (
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-[#88847D] transition-transform duration-200 group-hover:text-[#E7BD70]",
              open && "rotate-180 text-[#F8D897]"
            )}
          />
        )}
      </button>

      {/* Floating Smoked-Glass Organization Popover */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={MOTION_VARIANTS.dropdown}
            transition={MOTION_TRANSITION.snappy}
            role="menu"
            aria-label="Organization workspace menu"
            className={cn(
              "niprix-glass-popover absolute z-50 w-64 overflow-hidden rounded-xl p-2 text-[#F8F5EE]",
              collapsed ? "left-full top-3 ml-3" : "left-4 right-4 top-full mt-2 w-auto"
            )}
          >
            <div className="rounded-lg bg-[rgba(49,45,38,0.42)] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-[#F8F5EE]">
                  {organizationName}
                </p>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[rgba(245,204,131,0.28)] bg-[rgba(210,164,76,0.16)] px-2 py-0.5 text-[10px] font-medium capitalize text-[#F8D897]">
                  <ShieldCheck className="h-3 w-3" />
                  {organizationStatus}
                </span>
              </div>
              {organizationEmail && (
                <p className="mt-1 truncate text-[11px] text-[#BEB9B0]">
                  {organizationEmail}
                </p>
              )}
            </div>

            <div className="mt-1.5 space-y-1">
              <Link
                href="/dashboard/events"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#BEB9B0] transition-colors hover:bg-[rgba(255,255,255,0.06)] hover:text-[#F8F5EE]"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[#D5A64E]" />
                <span>Manage Organization Events</span>
              </Link>
              <Link
                href="/dashboard/settings"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#BEB9B0] transition-colors hover:bg-[rgba(255,255,255,0.06)] hover:text-[#F8F5EE]"
              >
                <Settings className="h-3.5 w-3.5 text-[#D5A64E]" />
                <span>Organization Settings</span>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
