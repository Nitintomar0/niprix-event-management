"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ExternalLink, Settings, Building2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ORGANIZATION_PROFILE, ORGANIZER_USER } from "@/constants/dashboard";
import { MOTION_VARIANTS } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Open organizer profile menu"
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-surface pl-1.5 pr-2.5 transition-colors hover:border-[var(--border-default)] hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
          open && "border-[var(--border-default)] bg-surface-muted"
        )}
      >
        <Avatar
          initials={ORGANIZER_USER.initials}
          label={ORGANIZER_USER.name}
          size="sm"
          tone="navy"
        />
        <span className="hidden text-left sm:block">
          <span className="block text-xs font-medium leading-tight text-navy-900">
            {ORGANIZER_USER.name}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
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
              <p className="font-display text-sm font-semibold text-navy-900">
                {ORGANIZER_USER.name}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {ORGANIZER_USER.role}
              </p>
              <div className="mt-2.5 flex items-center gap-2 rounded-md bg-surface-muted/80 px-2.5 py-1.5">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                <span className="truncate text-xs font-medium text-navy-900">
                  {ORGANIZATION_PROFILE.name}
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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
