"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { useSmoothScroll } from "@/providers/SmoothScrollProvider";
import { HomeBrandMark } from "@/components/home/HomeBrandMark";
import { MobileNavigation } from "@/components/home/MobileNavigation";
import { cn } from "@/lib/utils";

const PRIMARY_NAV_ITEMS = [
  { label: "About", href: "#about" },
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Capabilities", href: "#platform-trust" },
] as const;

const PRODUCT_DROPDOWN_LINKS = [
  {
    label: "Workspace Preview",
    description: "Explore dashboard, builder & analytics screens",
    href: "#product-preview",
  },
  {
    label: "Organizer Dashboard",
    description: "Sign in or manage your live organization events",
    href: "/dashboard",
  },
  {
    label: "Architecture Pillars",
    description: "Atomic ticketing, dynamic forms & RLS isolation",
    href: "#platform-metrics",
  },
] as const;

export function HomeNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [productMenuOpen, setProductMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { scrollTo } = useSmoothScroll();

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!productMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setProductMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProductMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [productMenuOpen]);

  const handleAnchorClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (!href.startsWith("#")) {
      setProductMenuOpen(false);
      setMobileOpen(false);
      return;
    }
    event.preventDefault();
    setProductMenuOpen(false);
    setMobileOpen(false);
    scrollTo(href, { offset: -74 });
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b transition-all duration-300",
        scrolled
          ? "border-[rgba(216,177,105,0.2)] bg-[#080807]/90 backdrop-blur-lg shadow-[0_14px_34px_-18px_rgba(0,0,0,0.85)]"
          : "border-[rgba(216,177,105,0.12)] bg-[#080807]/95 backdrop-blur-sm"
      )}
    >
      <div
        className={cn(
          "mx-auto flex w-full max-w-[1260px] items-center justify-between gap-4 px-5 transition-[height] duration-300 sm:px-7 lg:px-8",
          scrolled ? "h-[68px]" : "h-[76px]"
        )}
      >
        {/* Left: Official NIPRIX Brand Lockup */}
        <Link
          href="/"
          className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9AD5B]"
        >
          <HomeBrandMark className="hidden sm:inline-flex" />
          <HomeBrandMark compact className="sm:hidden" />
        </Link>

        {/* Center: Clean Desktop Navigation */}
        <nav
          aria-label="Primary homepage navigation"
          className="hidden items-center gap-7 lg:flex"
        >
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              aria-expanded={productMenuOpen}
              aria-haspopup="menu"
              onClick={() => setProductMenuOpen((prev) => !prev)}
              className="group inline-flex cursor-pointer items-center gap-1.5 py-2 text-[13.5px] font-medium text-[#C9C4B9] transition-colors hover:text-[#F7F4ED]"
            >
              <span>Product</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-[#C99A45] transition-transform duration-200",
                  productMenuOpen && "rotate-180"
                )}
              />
            </button>

            {productMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-2 w-72 rounded-xl border border-[rgba(216,177,105,0.24)] bg-[#11110F] p-2 shadow-[0_24px_56px_-16px_rgba(0,0,0,0.85)]"
              >
                {PRODUCT_DROPDOWN_LINKS.map((item) =>
                  item.href.startsWith("#") ? (
                    <a
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      onClick={(event) => handleAnchorClick(event, item.href)}
                      className="block rounded-lg px-3.5 py-2.5 transition-colors hover:bg-[#1A1915]"
                    >
                      <span className="block text-sm font-medium text-[#F7F4ED]">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#918B80]">
                        {item.description}
                      </span>
                    </a>
                  ) : (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setProductMenuOpen(false)}
                      className="block rounded-lg px-3.5 py-2.5 transition-colors hover:bg-[#1A1915]"
                    >
                      <span className="block text-sm font-medium text-[#F7F4ED]">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#918B80]">
                        {item.description}
                      </span>
                    </Link>
                  )
                )}
              </div>
            )}
          </div>

          {PRIMARY_NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(event) => handleAnchorClick(event, item.href)}
              className="group relative py-2 text-[13.5px] font-medium text-[#C9C4B9] transition-colors hover:text-[#F7F4ED]"
            >
              <span>{item.label}</span>
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-1 h-[1.5px] origin-left scale-x-0 bg-[#D9AD5B] transition-transform duration-300 group-hover:scale-x-100"
              />
            </a>
          ))}
        </nav>

        {/* Right: Auth CTAs & Mobile Trigger */}
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden h-9 items-center justify-center rounded-full border border-[rgba(216,177,105,0.28)] bg-[#11110F] px-4.5 text-[13px] font-medium text-[#F7F4ED] transition-colors hover:border-[#D9AD5B] hover:bg-[#181713] sm:inline-flex"
          >
            Sign in
          </Link>

          <Link
            href="/signup"
            className="home-gold-cta hidden h-9 items-center justify-center gap-1.5 rounded-full px-5 text-[13px] font-semibold sm:inline-flex"
          >
            <span>Create Organization</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-home-menu"
            aria-label={
              mobileOpen ? "Close navigation menu" : "Open navigation menu"
            }
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[rgba(216,177,105,0.28)] bg-[#141310] text-[#F7F4ED] transition-colors hover:border-[#D9AD5B] lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-4.5 w-4.5 text-[#D9AD5B]" />
            ) : (
              <Menu className="h-4.5 w-4.5 text-[#D9AD5B]" />
            )}
          </button>
        </div>
      </div>

      <MobileNavigation
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        navItems={PRIMARY_NAV_ITEMS}
        onAnchorNavigate={handleAnchorClick}
      />
    </header>
  );
}
