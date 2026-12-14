"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ExternalLink,
  Loader2,
  LogOut,
  MoreVertical,
  Settings,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MOTION_TRANSITION, MOTION_VARIANTS } from "@/lib/motion";
import { useDashboardAuth } from "@/providers/DashboardAuthProvider";
import { cn } from "@/lib/utils";

function getUserInitials(nameOrEmail: string): string {
  const cleaned = nameOrEmail.trim();
  if (!cleaned) return "NP";
  const words = cleaned.split(/[\s@._-]+/).filter(Boolean);
  if (words.length >= 2 && words[0] && words[1]) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

interface SidebarUserProfileProps {
  collapsed: boolean;
  onNavigate?: () => void;
}

export function SidebarUserProfile({
  collapsed,
  onNavigate,
}: SidebarUserProfileProps) {
  const router = useRouter();
  const auth = useDashboardAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const accountEmail = auth?.user.email ?? "Authenticated Session";
  const displayName = auth?.user.displayName ?? accountEmail;
  const initials = getUserInitials(displayName || accountEmail);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      setMenuOpen(false);
      onNavigate?.();
      router.refresh();
      router.push("/login");
    }
  };

  return (
    <div ref={containerRef} className="relative z-30 p-4 pt-2">
      <div
        className={cn(
          "niprix-glass-surface flex items-center rounded-2xl transition-all",
          collapsed ? "justify-center p-2" : "justify-between gap-2.5 p-2.5"
        )}
      >
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label="Open signed-in account menu"
          title={collapsed ? accountEmail : undefined}
          className={cn(
            "group flex min-w-0 flex-1 cursor-pointer items-center rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7BD70]/60",
            collapsed ? "justify-center" : "gap-2.5"
          )}
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[rgba(245,204,131,0.42)] bg-gradient-to-br from-[#2B2720] to-[#171511] text-xs font-semibold text-[#F8D897] shadow-[0_0_12px_rgba(213,166,78,0.2)]"
          >
            {initials}
          </span>

          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium leading-tight text-[#F8F5EE]">
                {accountEmail}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#BEB9B0]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                />
                <span>Signed In</span>
              </p>
            </div>
          )}

          {!collapsed && (
            <MoreVertical className="h-4 w-4 shrink-0 text-[#88847D] transition-colors group-hover:text-[#F8D897]" />
          )}
        </button>
      </div>

      {/* Floating Smoked-Glass User Profile Menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={MOTION_VARIANTS.dropdown}
            transition={MOTION_TRANSITION.snappy}
            role="menu"
            aria-label="Account actions"
            className={cn(
              "niprix-glass-popover absolute z-50 w-60 overflow-hidden rounded-xl p-1.5 text-[#F8F5EE]",
              collapsed ? "bottom-4 left-full ml-3" : "bottom-full left-4 right-4 mb-2 w-auto"
            )}
          >
            <div className="border-b border-[rgba(255,246,229,0.1)] px-3 py-2">
              <p className="truncate text-xs font-semibold text-[#F8F5EE]">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-[#88847D]">
                {accountEmail}
              </p>
            </div>

            <div className="mt-1 space-y-0.5">
              <Link
                href="/dashboard/settings"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#BEB9B0] transition-colors hover:bg-[rgba(255,255,255,0.06)] hover:text-[#F8F5EE]"
              >
                <Settings className="h-3.5 w-3.5 text-[#D5A64E]" />
                <span>Account &amp; Organization</span>
              </Link>

              <Link
                href="/"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-[#BEB9B0] transition-colors hover:bg-[rgba(255,255,255,0.06)] hover:text-[#F8F5EE]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ExternalLink className="h-3.5 w-3.5 text-[#D5A64E]" />
                  <span>Public Homepage</span>
                </span>
                <span className="font-mono text-[10px] text-[#88847D]">/</span>
              </Link>

              <div className="my-1 border-t border-[rgba(255,246,229,0.1)]" />

              <button
                type="button"
                role="menuitem"
                disabled={signingOut}
                onClick={handleSignOut}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#F48A7C] transition-colors hover:bg-[rgba(180,35,24,0.2)] disabled:opacity-60"
              >
                {signingOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                <span>{signingOut ? "Signing out..." : "Sign out"}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
