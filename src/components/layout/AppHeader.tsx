"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Globe,
  Menu,
  Search,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SearchInput } from "@/components/common/SearchInput";
import { NotificationButton } from "@/components/layout/NotificationButton";
import { ProfileMenu } from "@/components/layout/ProfileMenu";
import {
  DASHBOARD_NAV_ITEMS,
  DEMO_EVENTS,
} from "@/constants/dashboard";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/dashboard/events": "Events",
  "/dashboard/participants": "Participants",
  "/dashboard/settings": "Settings",
};

const QUICK_ROUTES = [
  ...DASHBOARD_NAV_ITEMS,
  {
    id: "public-home",
    label: "Public Homepage",
    href: "/",
    description: "NIPRIX Event Management product showcase & entry page",
  },
] as const;

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName.toLowerCase();
  return (
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select" ||
    target.isContentEditable
  );
}

interface AppHeaderProps {
  onOpenMobileMenu: () => void;
}

export function AppHeader({ onOpenMobileMenu }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState("");

  const currentTitle = ROUTE_TITLES[pathname] ?? "Workspace";

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      if (event.key === "/" && !isEditableElement(event.target) && !commandOpen) {
        event.preventDefault();
        setCommandOpen(true);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [commandOpen]);

  const filteredPages = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return QUICK_ROUTES;
    return QUICK_ROUTES.filter(
      (item) =>
        item.label.toLowerCase().includes(normalized) ||
        item.description.toLowerCase().includes(normalized) ||
        item.href.toLowerCase().includes(normalized)
    );
  }, [query]);

  const filteredEvents = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return DEMO_EVENTS.slice(0, 4);
    return DEMO_EVENTS.filter(
      (evt) =>
        evt.title.toLowerCase().includes(normalized) ||
        evt.city.toLowerCase().includes(normalized) ||
        evt.code.toLowerCase().includes(normalized)
    ).slice(0, 5);
  }, [query]);

  const handleNavigate = (href: string) => {
    setCommandOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-canvas/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--border-default)] bg-surface text-ink-900 transition-colors hover:bg-surface-muted lg:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-sm"
          >
            <Link
              href="/"
              className="hidden text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-ink-900 sm:inline"
            >
              NIPRIX
            </Link>
            <ChevronRight
              aria-hidden="true"
              className="hidden h-3.5 w-3.5 text-[var(--text-muted)] sm:inline"
            />
            <Link
              href="/dashboard"
              className="hidden text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-ink-900 md:inline"
            >
              Workspace
            </Link>
            <ChevronRight
              aria-hidden="true"
              className="hidden h-3.5 w-3.5 text-[var(--text-muted)] md:inline"
            />
            <span className="truncate font-display text-sm font-semibold text-ink-900">
              {currentTitle}
            </span>
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Open quick search and navigation"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[var(--border-default)] bg-surface px-2.5 text-xs text-[var(--text-muted)] shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--border-strong)] hover:text-ink-900 sm:w-52 sm:justify-between cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick search...</span>
            </span>
            <kbd className="hidden rounded border border-[var(--border-subtle)] bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] sm:inline-block">
              ⌘K
            </kbd>
          </button>

          <NotificationButton />
          <ProfileMenu />
        </div>
      </header>

      <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
        <DialogContent className="max-w-lg p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-lg">Quick Navigation</DialogTitle>
            <DialogDescription>
              Jump between NIPRIX Event Management routes or inspect sample events.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search routes or event titles..."
              ariaLabel="Quick search routes and events"
            />
          </div>

          <div
            data-lenis-prevent
            className="mt-4 max-h-72 space-y-4 overflow-y-auto pr-1"
          >
            {filteredPages.length > 0 && (
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Application Routes
                </p>
                <div className="space-y-1">
                  {filteredPages.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.href)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-surface-muted cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        {item.href === "/" && (
                          <Globe className="h-3.5 w-3.5 text-cobalt-600" />
                        )}
                        <div>
                          <p className="font-medium text-ink-900">
                            {item.label}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredEvents.length > 0 && (
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Sample Events
                </p>
                <div className="space-y-1">
                  {filteredEvents.map((evt) => (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => handleNavigate("/dashboard/events")}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-surface-muted cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <CalendarDays className="h-4 w-4 shrink-0 text-cobalt-600" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink-900">
                            {evt.title}
                          </p>
                          <p className="truncate text-xs text-[var(--text-muted)]">
                            {evt.dateLabel} · {evt.city}
                          </p>
                        </div>
                      </div>
                      <EventStatusBadge status={evt.status} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredPages.length === 0 && filteredEvents.length === 0 && (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                No matching routes or events found for &ldquo;{query}&rdquo;.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
