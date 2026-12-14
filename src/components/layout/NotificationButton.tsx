"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Bell, CheckCheck, Inbox } from "lucide-react";
import { MOTION_VARIANTS } from "@/lib/motion";
import { useDashboardAuth } from "@/providers/DashboardAuthProvider";
import { cn } from "@/lib/utils";
import type { LiveOrganizerNotification } from "@/types/auth";

export function NotificationButton() {
  const auth = useDashboardAuth();
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});
  const containerRef = useRef<HTMLDivElement>(null);

  const notifications: LiveOrganizerNotification[] = (
    auth?.notifications ?? []
  ).map((item) => ({
    ...item,
    unread: item.unread && !readIds[item.id],
  }));

  const unreadCount = notifications.filter((item) => item.unread).length;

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

  const markAllRead = () => {
    const next: Record<string, boolean> = {};
    for (const item of notifications) {
      next[item.id] = true;
    }
    setReadIds(next);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
        className={cn(
          "relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] text-[var(--overview-text-secondary)] shadow-[0_1px_2px_rgba(36,32,25,0.04)] transition-colors hover:border-[#C9A66B]/55 hover:bg-[var(--overview-card-secondary)] hover:text-[var(--overview-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
          open &&
            "border-[#C9A66B]/60 bg-[var(--overview-card-secondary)] text-[var(--overview-text-primary)]"
        )}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#D5A64E] ring-2 ring-[#FFFEFB]"
          />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={MOTION_VARIANTS.dropdown}
            role="dialog"
            aria-label="Workspace notifications"
            className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] origin-top-right overflow-hidden rounded-xl border border-[var(--border-default)] bg-surface shadow-[var(--shadow-lg)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-semibold text-navy-900">
                  Workspace Alerts
                </span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-cobalt-50 px-2 py-0.5 font-mono text-[10px] font-medium text-cobalt-700">
                    {unreadCount} new
                  </span>
                )}
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-600 cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="px-5 py-7 text-center space-y-2.5">
                <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-surface-muted text-[var(--text-muted)]">
                  <Inbox className="h-4 w-4" />
                </span>
                <p className="text-xs font-semibold text-ink-900">
                  All caught up
                </p>
                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  No pending operational alerts for{" "}
                  {auth?.organization.organizationName ?? "your organization"}.
                </p>
                <Link
                  href="/dashboard/events"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-cobalt-700 hover:underline"
                >
                  Open Events Directory
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <div
                data-lenis-prevent
                className="max-h-72 divide-y divide-[var(--border-subtle)] overflow-y-auto"
              >
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "px-4 py-3 transition-colors",
                      item.unread ? "bg-blue-50/40" : "bg-surface"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {item.href ? (
                        <Link
                          href={item.href}
                          onClick={() => setOpen(false)}
                          className="text-xs font-semibold leading-snug text-navy-900 hover:text-cobalt-700"
                        >
                          {item.title}
                        </Link>
                      ) : (
                        <p className="text-xs font-semibold leading-snug text-navy-900">
                          {item.title}
                        </p>
                      )}
                      {item.unread && (
                        <span
                          aria-hidden="true"
                          className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-cobalt-600"
                        />
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.detail}
                    </p>
                    <p className="mt-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                      {item.timestamp}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
