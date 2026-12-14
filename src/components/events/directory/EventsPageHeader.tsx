"use client";

import { useRef } from "react";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "framer-motion";
import { Building2, Plus } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";

interface EventsPageHeaderProps {
  organizationName?: string;
  className?: string;
}

export function EventsPageHeader({
  organizationName,
  className,
}: EventsPageHeaderProps) {
  const headerRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useGSAP(
    () => {
      if (shouldReduceMotion || !headerRef.current) {
        return;
      }

      gsap.from("[data-events-hero]", {
        y: 12,
        opacity: 0,
        duration: 0.42,
        stagger: 0.05,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: headerRef, dependencies: [shouldReduceMotion] }
  );

  return (
    <header
      ref={headerRef}
      className={cn(
        "flex flex-col gap-4 border-b border-[var(--overview-divider)] pb-5 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-1.5">
        <div
          data-events-hero
          className="flex flex-wrap items-center gap-2.5"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A7230]">
            Event Management
          </span>
          {organizationName ? (
            <span className="inline-flex max-w-[260px] items-center gap-1.5 truncate rounded-full border border-[#DFC28C]/55 bg-[#F7EAD0]/75 px-2.5 py-0.5 text-[11px] font-medium text-[#54462E]">
              <Building2 className="h-3 w-3 shrink-0 text-[#9A7230]" />
              <span className="truncate">{organizationName}</span>
            </span>
          ) : null}
        </div>

        <h1
          data-events-hero
          className="font-serif text-[2rem] leading-[1.06] tracking-[-0.015em] text-[#15181F] sm:text-[2.3rem] lg:text-[2.5rem]"
        >
          Your Events
        </h1>

        <p
          data-events-hero
          className="max-w-2xl text-sm leading-relaxed text-[var(--overview-text-secondary)]"
        >
          Create, organize and manage all your event programs from one
          workspace.
        </p>
      </div>

      <div data-events-hero className="shrink-0">
        <Link
          href="/dashboard/events/new"
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#D4A44D]/75 bg-gradient-to-b from-[#F8DC95] via-[#ECC068] to-[#DBAA4F] px-5 text-xs font-semibold text-[#1B1711] shadow-[0_4px_14px_rgba(213,166,78,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-[1.03] hover:shadow-[0_8px_20px_rgba(213,166,78,0.34)] active:translate-y-0 sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A64E]"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.2]" />
          <span>Create Event</span>
        </Link>
      </div>
    </header>
  );
}
