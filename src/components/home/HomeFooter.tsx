"use client";

import Link from "next/link";
import { BRAND } from "@/constants/brand";
import { useSmoothScroll } from "@/providers/SmoothScrollProvider";
import { HomeBrandMark } from "@/components/home/HomeBrandMark";

const SECTION_LINKS = [
  { label: "About NIPRIX", href: "#about" },
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Capabilities", href: "#platform-trust" },
] as const;

const WORKSPACE_LINKS = [
  { label: "Organizer Dashboard", href: "/dashboard" },
  { label: "Sign In", href: "/login" },
  { label: "Create Organization", href: "/signup" },
  { label: "Events Directory", href: "/dashboard/events" },
  { label: "Participants", href: "/dashboard/participants" },
] as const;

export function HomeFooter() {
  const { scrollTo } = useSmoothScroll();

  const handleAnchor = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (!href.startsWith("#")) return;
    event.preventDefault();
    scrollTo(href, { offset: -74 });
  };

  return (
    <footer className="border-t border-[rgba(216,177,105,0.2)] bg-[#080807] text-[#F7F4ED]">
      <div className="mx-auto w-full max-w-[1260px] px-5 py-14 sm:px-7 sm:py-16 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand Summary */}
          <div className="space-y-4 md:col-span-5">
            <Link
              href="/"
              className="inline-block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9AD5B]"
            >
              <HomeBrandMark />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-[#918B80]">
              {BRAND.tagline}. Thoughtfully structured event pages, custom
              registrations, and attendee operations for modern organizations.
            </p>
          </div>

          {/* Real Links Only */}
          <div className="grid grid-cols-2 gap-8 md:col-span-7 md:justify-items-end">
            <div>
              <p className="mb-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D9AD5B]">
                Platform
              </p>
              <ul className="space-y-2.5 text-sm">
                {SECTION_LINKS.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      onClick={(event) => handleAnchor(event, link.href)}
                      className="text-[#C9C4B9] transition-colors hover:text-[#F1CB7A]"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="mb-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D9AD5B]">
                Workspace
              </p>
              <ul className="space-y-2.5 text-sm">
                {WORKSPACE_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[#C9C4B9] transition-colors hover:text-[#F1CB7A]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="my-9 h-px w-full bg-[rgba(216,177,105,0.16)]" />

        <div className="flex flex-col justify-between gap-3 text-xs text-[#918B80] sm:flex-row sm:items-center">
          <p>
            © {BRAND.copyrightYear} {BRAND.name}. All rights reserved.
          </p>
          <p className="text-[#C99A45]/85">
            Editorial Event Management · Branded Pages · Dynamic Registration
          </p>
        </div>
      </div>
    </footer>
  );
}
