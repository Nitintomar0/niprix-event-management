"use client";

import Link from "next/link";
import { BRAND } from "@/constants/brand";
import { useSmoothScroll } from "@/providers/SmoothScrollProvider";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Container } from "@/components/layout/Container";
import { Separator } from "@/components/ui/separator";

export function Footer() {
  const { scrollTo } = useSmoothScroll();

  const handleAnchor = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (!href.startsWith("#")) {
      return;
    }
    event.preventDefault();
    scrollTo(href, { offset: -76 });
  };

  return (
    <footer className="mt-auto border-t border-[var(--border-subtle)] bg-ink-950 text-white">
      <Container className="py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <Link href="/" className="inline-block rounded-md">
              <BrandLogo tone="light" />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-[var(--text-on-navy-muted)]">
              {BRAND.tagline}. Thoughtfully structured event pages and calm
              organizer operations.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-2 md:col-span-7">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ivory/60">
                Platform
              </p>
              <ul className="space-y-2.5 text-sm">
                {BRAND.navLinks.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      onClick={(e) => handleAnchor(e, link.href)}
                      className="text-[var(--text-on-navy-muted)] transition-colors hover:text-white"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ivory/60">
                Workspace
              </p>
              <ul className="space-y-2.5 text-sm">
                {BRAND.workspaceLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[var(--text-on-navy-muted)] transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <Separator className="my-8 bg-white/10" />

        <div className="flex flex-col justify-between gap-3 text-xs text-[var(--text-on-navy-muted)] sm:flex-row sm:items-center">
          <p>
            © {BRAND.copyrightYear} {BRAND.name}. UI &amp; Workspace Preview
            (local demo dataset).
          </p>
          <p>Midnight Ink · Warm Ivory · Royal Cobalt</p>
        </div>
      </Container>
    </footer>
  );
}
