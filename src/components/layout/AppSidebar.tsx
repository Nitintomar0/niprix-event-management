"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  LayoutDashboard,
  Settings,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { DASHBOARD_NAV_ITEMS } from "@/constants/dashboard";
import { MOTION_TRANSITION } from "@/lib/motion";
import { useDashboardAuth } from "@/providers/DashboardAuthProvider";
import { useSmoothScroll } from "@/providers/SmoothScrollProvider";
import { cn } from "@/lib/utils";

const NAV_ICON_MAP = {
  overview: LayoutDashboard,
  events: CalendarDays,
  participants: Users,
  settings: Settings,
} as const;

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const auth = useDashboardAuth();
  const [logoFailed, setLogoFailed] = useState(false);

  const organizationName =
    auth?.organization.organizationName ?? "NIPRIX Organization";
  const organizationStatus = auth?.organization.status ?? "active";
  const logoUrl = !logoFailed ? auth?.organization.logoUrl : null;

  const isRouteActive = (href: string) => {
    if (href === "/dashboard") {
      return pathname === "/dashboard";
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div>
        {/* Brand Header — links back to Public Homepage `/` */}
        <div className="flex h-[60px] items-center border-b border-[var(--border-subtle)] px-5">
          <Link
            href="/"
            onClick={onNavigate}
            aria-label="NIPRIX Event Management home"
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo />
          </Link>
        </div>

        {/* Workspace Identity */}
        <div className="px-3.5 pt-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              {logoUrl ? (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[var(--border-subtle)] bg-white p-0.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logoUrl}
                    alt={`${organizationName} logo`}
                    onError={() => setLogoFailed(true)}
                    className="h-full w-full object-contain"
                  />
                </span>
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-ink-900 text-white">
                  <Building2 className="h-3.5 w-3.5" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-semibold text-ink-900">
                  {organizationName}
                </p>
                <p className="truncate text-[11px] capitalize text-[var(--text-muted)]">
                  {organizationStatus} Organization
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Primary Navigation */}
        <div className="px-3.5 pt-6">
          <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Workspace
          </p>
          <nav aria-label="Dashboard navigation" className="space-y-1">
            {DASHBOARD_NAV_ITEMS.map((item) => {
              const Icon = NAV_ICON_MAP[item.id];
              const active = isRouteActive(item.href);

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "text-ink-900"
                      : "text-[var(--text-secondary)] hover:bg-surface-muted/70 hover:text-ink-900"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="niprix-sidebar-active"
                      transition={MOTION_TRANSITION.spring}
                      className="absolute inset-0 rounded-lg border border-cobalt-200 bg-cobalt-50/90"
                    />
                  )}
                  <Icon
                    className={cn(
                      "relative z-10 h-4 w-4 shrink-0 transition-colors",
                      active
                        ? "text-cobalt-700"
                        : "text-[var(--text-muted)] group-hover:text-ink-900"
                    )}
                  />
                  <span className="relative z-10 truncate">{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="relative z-10 ml-auto h-1.5 w-1.5 rounded-full bg-coral-500"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Return to Public Homepage */}
      <div className="border-t border-[var(--border-subtle)] p-3.5">
        <div className="mb-2.5 rounded-lg border border-[var(--border-subtle)] bg-ivory-soft px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
            Signed In
          </p>
          <p className="mt-0.5 truncate text-[11px] leading-snug text-[var(--text-secondary)]">
            {auth?.user.email ?? "Authenticated organizer session"}
          </p>
        </div>
        <Link
          href="/"
          onClick={onNavigate}
          className="flex min-h-10 items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-surface-muted hover:text-ink-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Public Homepage
        </Link>
      </div>
    </div>
  );
}

export function AppSidebar() {
  return (
    <aside
      aria-label="Primary sidebar"
      className="hidden w-[248px] shrink-0 border-r border-[var(--border-subtle)] bg-surface lg:block"
    >
      <div className="sticky top-0 h-dvh">
        <SidebarBody />
      </div>
    </aside>
  );
}

interface MobileSidebarDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function MobileSidebarDrawer({
  open,
  onClose,
}: MobileSidebarDrawerProps) {
  const { stop, start } = useSmoothScroll();

  useEffect(() => {
    if (open) {
      stop();
    } else {
      start();
    }
    return () => {
      start();
    };
  }, [open, stop, start]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-ink-950/45 backdrop-blur-xs"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation drawer"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={MOTION_TRANSITION.smooth}
            data-lenis-prevent
            className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] overflow-y-auto border-r border-[var(--border-default)] bg-surface shadow-[var(--shadow-lg)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-[var(--text-secondary)] hover:bg-surface-muted hover:text-ink-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarBody onNavigate={onClose} />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
