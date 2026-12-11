"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, LayoutDashboard, Menu, X } from "lucide-react";
import { BRAND } from "@/constants/brand";
import { MOTION_VARIANTS } from "@/lib/motion";
import { useSmoothScroll } from "@/providers/SmoothScrollProvider";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";
import { MotionPressable } from "@/components/animations/MotionPrimitives";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { scrollTo } = useSmoothScroll();

  const handleAnchorClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (!href.startsWith("#")) {
      return;
    }
    event.preventDefault();
    setMobileOpen(false);
    scrollTo(href, { offset: -76 });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-canvas/90 backdrop-blur-md">
      <Container className="flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 md:flex"
          >
            {BRAND.navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleAnchorClick(e, link.href)}
                className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-ink-900"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/login"
            className="hidden rounded-md px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-ink-900 sm:inline-flex"
          >
            Sign in
          </Link>

          <Link
            href="/signup"
            className="hidden rounded-md px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-ink-900 lg:inline-flex"
          >
            Create Organization
          </Link>

          <div className="hidden sm:block">
            <MotionPressable>
              <Button variant="primary" size="sm" asChild>
                <Link href="/dashboard">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Open Dashboard
                </Link>
              </Button>
            </MotionPressable>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={
              mobileOpen ? "Close navigation menu" : "Open navigation menu"
            }
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-default)] bg-surface text-ink-900 md:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </Container>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={MOTION_VARIANTS.dropdown}
            className="border-t border-[var(--border-subtle)] bg-surface px-5 py-4 shadow-[var(--shadow-md)] md:hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col space-y-1"
            >
              {BRAND.navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleAnchorClick(e, link.href)}
                  className="flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-[var(--text-secondary)] hover:bg-surface-muted hover:text-ink-900"
                >
                  {link.label}
                </a>
              ))}

              <div className="pt-3 mt-2 border-t border-[var(--border-subtle)] flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="md" asChild className="w-full">
                    <Link href="/login" onClick={() => setMobileOpen(false)}>
                      Sign in
                    </Link>
                  </Button>
                  <Button variant="secondary" size="md" asChild className="w-full">
                    <Link href="/signup" onClick={() => setMobileOpen(false)}>
                      Sign up
                    </Link>
                  </Button>
                </div>
                <Button variant="primary" size="md" asChild className="w-full">
                  <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
                    <LayoutDashboard className="h-4 w-4" />
                    Open Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
