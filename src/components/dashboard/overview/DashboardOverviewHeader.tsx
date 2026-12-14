"use client";

import { useRef } from "react";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "framer-motion";
import { CalendarDays, Plus, Users } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";

interface DashboardOverviewHeaderProps {
  organizationName: string;
  currentDateLabel: string;
  className?: string;
}

export function DashboardOverviewHeader({
  organizationName,
  currentDateLabel,
  className,
}: DashboardOverviewHeaderProps) {
  const containerRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useGSAP(
    () => {
      if (shouldReduceMotion || !containerRef.current) {
        return;
      }

      gsap.from("[data-overview-hero]", {
        y: 12,
        opacity: 0,
        duration: 0.45,
        stagger: 0.05,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: containerRef, dependencies: [shouldReduceMotion] }
  );

  return (
    <header
      ref={containerRef}
      className={cn(
        "flex flex-col gap-4 border-b border-[var(--overview-divider)] pb-5 lg:flex-row lg:items-end lg:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-1.5">
        <div
          data-overview-hero
          className="flex flex-wrap items-center gap-2.5"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A7230]">
            Organizer Overview
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFC28C]/55 bg-[#F7EAD0]/75 px-2.5 py-0.5 text-[11px] font-medium text-[#54462E] tabular-nums">
            <CalendarDays className="h-3 w-3 text-[#9A7230]" />
            <span>{currentDateLabel}</span>
          </span>
        </div>

        <h1
          data-overview-hero
          className="font-serif text-[2rem] leading-[1.06] tracking-[-0.015em] text-[#15181F] sm:text-[2.25rem] lg:text-[2.45rem]"
        >
          Welcome back, {organizationName}
        </h1>

        <p
          data-overview-hero
          className="max-w-2xl text-sm leading-relaxed text-[var(--overview-text-secondary)]"
        >
          Monitor live event programs, registration pipelines, and attendee
          confirmations for {organizationName}.
        </p>
      </div>

      <div
        data-overview-hero
        className="flex flex-wrap items-center gap-2.5 lg:shrink-0"
      >
        <Link
          href="/dashboard/participants"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-4 text-xs font-medium text-[var(--overview-text-primary)] shadow-[0_1px_2px_rgba(36,32,25,0.05)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#C9A66B]/55 hover:bg-[var(--overview-card-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Users className="h-3.5 w-3.5 text-[var(--overview-text-secondary)]" />
          <span>View Participants</span>
        </Link>

        <Link
          href="/dashboard/events"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] px-4 text-xs font-medium text-[var(--overview-text-primary)] shadow-[0_1px_2px_rgba(36,32,25,0.05)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#C9A66B]/55 hover:bg-[var(--overview-card-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CalendarDays className="h-3.5 w-3.5 text-[var(--overview-text-secondary)]" />
          <span>Events</span>
        </Link>

        <Link
          href="/dashboard/events/new"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-[#D4A44D]/70 bg-gradient-to-b from-[#F8DC95] via-[#ECC068] to-[#DBAA4F] px-4.5 text-xs font-semibold text-[#1B1711] shadow-[0_4px_14px_rgba(213,166,78,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-[1.03] hover:shadow-[0_8px_20px_rgba(213,166,78,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5A64E]"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.2]" />
          <span>Create Event</span>
        </Link>
      </div>
    </header>
  );
}
