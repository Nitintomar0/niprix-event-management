"use client";

import { useState } from "react";
import { AppHeader } from "@/components/layout/AppHeader";
import {
  AppSidebar,
  MobileSidebarDrawer,
} from "@/components/layout/AppSidebar";
import { DashboardPageTransition } from "@/components/layout/DashboardPageTransition";
import { DashboardAuthProvider } from "@/providers/DashboardAuthProvider";
import type { DashboardAuthContext } from "@/types/auth";

interface DashboardShellProps {
  authContext: DashboardAuthContext;
  children: React.ReactNode;
}

export function DashboardShell({
  authContext,
  children,
}: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <DashboardAuthProvider value={authContext}>
      <div className="flex min-h-dvh bg-[var(--workspace-bg)] text-[var(--workspace-text)]">
        <AppSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />
        <MobileSidebarDrawer
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
          <main className="flex min-w-0 flex-1 flex-col">
            <DashboardPageTransition>{children}</DashboardPageTransition>
          </main>
        </div>
      </div>
    </DashboardAuthProvider>
  );
}
