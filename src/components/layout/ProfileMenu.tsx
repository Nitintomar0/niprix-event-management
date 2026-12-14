"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  ChevronDown,
  ExternalLink,
  Loader2,
  LogOut,
  Settings,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/client";
import { useDashboardAuth } from "@/providers/DashboardAuthProvider";
import { MOTION_VARIANTS } from "@/lib/motion";
import { cn } from "@/lib/utils";

function getInitials(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]?.[0] ?? ""}${words[1]?.[0] ?? ""}`.toUpperCase();
  }
  return label.slice(0, 2).toUpperCase() || "NP";
}

export function ProfileMenu() {
  const router = useRouter();
  const auth = useDashboardAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const organizationName =
    auth?.organization.organizationName ?? "NIPRIX Organization";
  const accountEmail = auth?.user.email ?? "";
  const logoUrl = !logoLoadFailed ? auth?.organization.logoUrl : null;
  const initials = getInitials(organizationName);

  useEffect(() => {
    if (!open) {
      return;
    }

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

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      setOpen(false);
      router.refresh();
      router.push("/login");
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Open organizer profile menu"
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] pl-1.5 pr-3 shadow-[0_1px_2px_rgba(36,32,25,0.04)] transition-colors hover:border-[#C9A66B]/55 hover:bg-[var(--overview-card-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
          open &&
            "border-[#C9A66B]/60 bg-[var(--overview-card-secondary)]"
        )}
      >
        {logoUrl ? (
          <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--overview-divider)] bg-white p-0.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl}
              alt={`${organizationName} logo`}
              onError={() => setLogoLoadFailed(true)}
              className="h-full w-full object-contain"
            />
          </span>
        ) : (
          <Avatar
            initials={initials}
            label={organizationName}
            size="sm"
            tone="navy"
          />
        )}
        <span className="hidden max-w-[140px] text-left sm:block">
          <span className="block truncate text-xs font-medium leading-tight text-[var(--overview-text-primary)]">
            {organizationName}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-[var(--overview-text-secondary)]" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={MOTION_VARIANTS.dropdown}
            role="menu"
            aria-label="Organizer account menu"
            className="absolute right-0 z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-xl border border-[var(--border-default)] bg-surface shadow-[var(--shadow-lg)]"
          >
            <div className="border-b border-[var(--border-subtle)] px-4 py-3">
              <p className="truncate font-display text-sm font-semibold text-navy-900">
                {organizationName}
              </p>
              {accountEmail && (
                <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                  {accountEmail}
                </p>
              )}
              <div className="mt-2.5 flex items-center gap-2 rounded-md bg-surface-muted/80 px-2.5 py-1.5">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                <span className="truncate text-xs font-medium capitalize text-navy-900">
                  Status: {auth?.organization.status ?? "active"}
                </span>
              </div>
            </div>

            <div className="p-1.5">
              <Link
                href="/dashboard/settings"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-surface-muted hover:text-navy-900"
              >
                <Settings className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                Organization Settings
              </Link>
              <Link
                href="/"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-surface-muted hover:text-navy-900"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  Product Showcase
                </span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  /
                </span>
              </Link>

              <div className="my-1 border-t border-[var(--border-subtle)]" />

              <button
                type="button"
                role="menuitem"
                disabled={signingOut}
                onClick={handleSignOut}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#B42318] transition-colors hover:bg-[#FEF3F2] disabled:opacity-60 cursor-pointer"
              >
                {signingOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
