"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, CheckCheck } from "lucide-react";
import { ORGANIZER_NOTIFICATIONS } from "@/constants/dashboard";
import { MOTION_VARIANTS } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { OrganizerNotification } from "@/types/dashboard";

export function NotificationButton() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<OrganizerNotification[]>(
    ORGANIZER_NOTIFICATIONS
  );
  const containerRef = useRef<HTMLDivElement>(null);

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
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
        className={cn(
          "relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-[var(--text-secondary)] transition-colors hover:border-[var(--border-default)] hover:bg-surface-muted hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
          open && "border-[var(--border-default)] bg-surface-muted text-navy-900"
        )}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent-500 ring-2 ring-surface"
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
            aria-label="Organizer notifications"
            className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] origin-top-right overflow-hidden rounded-xl border border-[var(--border-default)] bg-surface shadow-[var(--shadow-lg)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-semibold text-navy-900">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-accent-50 px-2 py-0.5 font-mono text-[10px] font-medium text-accent-600">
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
                    <p className="text-xs font-semibold leading-snug text-navy-900">
                      {item.title}
                    </p>
                    {item.unread && (
                      <span
                        aria-hidden="true"
                        className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-500"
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
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
