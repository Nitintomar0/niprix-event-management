"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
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
import { DASHBOARD_NAV_ITEMS } from "@/constants/dashboard";

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/dashboard/events": "Events",
  "/dashboard/events/new": "Create Event",
  "/dashboard/participants": "Participants",
  "/dashboard/settings": "Settings",
};

const QUICK_ROUTES = [
  ...DASHBOARD_NAV_ITEMS,
  {
    id: "create-event",
    label: "Create Draft Event",
    href: "/dashboard/events/new",
    description: "Configure details, schedule, venue, capacity, and media",
  },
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

  const currentTitle =
    ROUTE_TITLES[pathname] ??
    (/^\/dashboard\/events\/[^/]+\/edit$/.test(pathname)
      ? "Edit Event"
      : /^\/dashboard\/events\/[^/]+\/page-builder$/.test(pathname)
        ? "Landing Page Builder"
        : /^\/dashboard\/events\/[^/]+\/form-builder$/.test(pathname)
          ? "Registration Form Builder"
          : /^\/dashboard\/events\/[^/]+\/tickets$/.test(pathname)
            ? "Ticket Categories & Capacity"
            : /^\/dashboard\/events\/[^/]+\/publish$/.test(pathname)
              ? "Publishing & Public Link"
              : /^\/dashboard\/events\/[^/]+\/participants$/.test(pathname)
                ? "Event Participants"
                : "Workspace");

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

  const handleNavigate = (href: string) => {
    setCommandOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[64px] items-center justify-between gap-3 border-b border-[var(--overview-divider)] bg-[var(--workspace-bg)]/92 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] text-[var(--overview-text-primary)] transition-colors hover:bg-[var(--overview-card-secondary)] lg:hidden cursor-pointer"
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
              className="hidden text-xs font-medium text-[var(--overview-text-secondary)] transition-colors hover:text-[var(--overview-text-primary)] xl:inline"
            >
              NIPRIX
            </Link>
            <ChevronRight
              aria-hidden="true"
              className="hidden h-3.5 w-3.5 text-[var(--overview-text-secondary)]/60 xl:inline"
            />
            <Link
              href="/dashboard"
              className="hidden text-xs font-medium text-[var(--overview-text-secondary)] transition-colors hover:text-[var(--overview-text-primary)] xl:inline"
            >
              Workspace
            </Link>
            <ChevronRight
              aria-hidden="true"
              className="hidden h-3.5 w-3.5 text-[var(--overview-text-secondary)]/60 xl:inline"
            />
            <span className="truncate font-display text-sm font-semibold text-[var(--overview-text-primary)]">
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
            className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-3 text-xs text-[var(--overview-text-secondary)] shadow-[0_1px_2px_rgba(36,32,25,0.04)] transition-colors hover:border-[#C9A66B]/55 hover:text-[var(--overview-text-primary)] sm:w-52 xl:w-60 sm:justify-between cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-[var(--overview-text-secondary)]" />
              <span className="hidden sm:inline">Quick search...</span>
            </span>
            <kbd className="hidden rounded-md border border-[var(--overview-divider)] bg-[var(--workspace-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--overview-text-secondary)] sm:inline-block">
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
              Jump between NIPRIX Event Management routes and event creation.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search application routes..."
              ariaLabel="Quick search application routes"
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

            {filteredPages.length === 0 && (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                No matching routes found for &ldquo;{query}&rdquo;.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
