"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, LayoutDashboard, LogIn } from "lucide-react";

interface NavDestination {
  label: string;
  href: string;
}

interface MobileNavigationProps {
  open: boolean;
  onClose: () => void;
  navItems: readonly NavDestination[];
  onAnchorNavigate: (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => void;
}

/**
 * Accessible slide-down mobile navigation drawer tailored for the dark
 * champagne-gold homepage palette with Escape-key dismissal and >=44px targets.
 */
export function MobileNavigation({
  open,
  onClose,
  navItems,
  onAnchorNavigate,
}: MobileNavigationProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          id="mobile-home-menu"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="border-t border-[rgba(216,177,105,0.2)] bg-[#0E0E0C]/98 px-5 py-5 backdrop-blur-xl lg:hidden"
        >
          <nav
            aria-label="Mobile homepage navigation"
            className="mx-auto flex max-w-[1260px] flex-col gap-1"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(event) => {
                  onAnchorNavigate(event, item.href);
                  onClose();
                }}
                className="flex min-h-11 items-center justify-between rounded-lg px-3.5 text-sm font-medium text-[#C9C4B9] transition-colors hover:bg-[#171714] hover:text-[#F7F4ED]"
              >
                <span>{item.label}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#C99A45]/75" />
              </a>
            ))}

            <div className="mt-3 flex flex-col gap-2.5 border-t border-[rgba(216,177,105,0.16)] pt-4">
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href="/login"
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[rgba(216,177,105,0.3)] bg-[#141310] px-4 text-sm font-medium text-[#F7F4ED] transition-colors hover:border-[#D9AD5B]"
                >
                  <LogIn className="h-3.5 w-3.5 text-[#D9AD5B]" />
                  Sign in
                </Link>
                <Link
                  href="/dashboard"
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[rgba(216,177,105,0.22)] bg-[#171714] px-4 text-sm font-medium text-[#C9C4B9] transition-colors hover:text-[#F7F4ED]"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 text-[#D9AD5B]" />
                  Dashboard
                </Link>
              </div>
              <Link
                href="/signup"
                onClick={onClose}
                className="home-gold-cta inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold"
              >
                Create Organization
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
