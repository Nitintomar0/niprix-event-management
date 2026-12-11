"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  CalendarDays,
  FileClock,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { adminLogoutAction } from "@/lib/admin/actions";
import type { PlatformAdminContextUser } from "@/types/admin";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  {
    href: "/admin/organizations",
    label: "Organizations",
    icon: Building2,
    exact: false,
  },
  { href: "/admin/events", label: "Events", icon: CalendarDays, exact: false },
  { href: "/admin/reports", label: "Reports", icon: Flag, exact: false },
  {
    href: "/admin/audit-logs",
    label: "Audit Logs",
    icon: FileClock,
    exact: false,
  },
] as const;

export function AdminShell({
  admin,
  children,
}: {
  admin: PlatformAdminContextUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-navy-900 text-white p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <Link href="/admin" className="inline-flex">
            <BrandLogo tone="light" size="sm" />
          </Link>
          <Badge variant="outline" className="border-white/20 bg-white/10 text-[10px] font-semibold uppercase tracking-wider text-white">
            Admin
          </Badge>
        </div>

        <nav aria-label="Platform admin navigation" className="space-y-1">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-white/15 text-white shadow-xs"
                    : "text-ivory/75 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-white/10 pt-4">
        <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-ivory/70">
            <ShieldCheck className="h-3.5 w-3.5 text-cobalt-300" />
            {admin.role === "super_admin" ? "Super Admin" : "Platform Admin"}
          </p>
          <p className="mt-1 truncate text-xs font-medium text-white">
            {admin.email}
          </p>
        </div>

        <form action={adminLogoutAction}>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="w-full justify-start border-white/20 bg-transparent text-white hover:bg-white/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-canvas flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 shadow-xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-ivory/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-surface/95 px-4 py-3 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin navigation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-surface text-ink-900 lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                NIPRIX Governance
              </p>
              <p className="truncate text-sm font-semibold text-ink-900">
                Platform Administration Console
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="rounded-lg border border-[var(--border-subtle)] bg-ivory-soft px-3 py-1.5 text-xs font-medium text-ink-900 transition-colors hover:bg-surface-muted"
          >
            Public Site
          </Link>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
