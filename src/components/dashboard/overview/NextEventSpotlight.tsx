"use client";

import { useRef } from "react";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  Globe,
  MapPin,
  Users,
} from "lucide-react";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { gsap } from "@/lib/gsap";
import { cn } from "@/lib/utils";
import type { DashboardEventCardModel } from "@/types/dashboard";

interface NextEventSpotlightProps {
  spotlightEvent: DashboardEventCardModel | null;
  className?: string;
}

export function NextEventSpotlight({
  spotlightEvent,
  className,
}: NextEventSpotlightProps) {
  const cardRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useGSAP(
    () => {
      if (shouldReduceMotion || !cardRef.current) {
        return;
      }

      gsap.from(cardRef.current, {
        y: 16,
        opacity: 0,
        duration: 0.5,
        delay: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: cardRef, dependencies: [shouldReduceMotion] }
  );

  const hasCapacity =
    spotlightEvent !== null && typeof spotlightEvent.capacity === "number";
  const utilizationPct =
    spotlightEvent && hasCapacity && (spotlightEvent.capacity ?? 0) > 0
      ? Math.min(
          100,
          Math.round(
            (spotlightEvent.registrations / (spotlightEvent.capacity ?? 1)) *
              100
          )
        )
      : 0;

  return (
    <aside
      ref={cardRef}
      aria-label="Next Event Spotlight"
      style={{
        background:
          "linear-gradient(135deg, #0E0D0B 0%, #15130E 52%, #1D1810 100%)",
      }}
      className={cn(
        "relative flex h-full min-h-[268px] flex-col justify-between overflow-hidden rounded-2xl border border-[rgba(229,185,105,0.34)] p-5.5 text-[#F8F5EE] shadow-[0_20px_44px_-20px_rgba(10,8,4,0.82),inset_0_1px_0_rgba(248,216,151,0.16)]",
        className
      )}
    >
      {/* Subtle atmospheric gold stage image + deep obsidian vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-stage-gold.jpg"
          alt=""
          className="absolute inset-y-0 right-0 h-full w-[68%] object-cover object-center opacity-35 mix-blend-lighten contrast-110 saturate-110"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, #0E0D0B 0%, rgba(14, 13, 11, 0.94) 48%, rgba(14, 13, 11, 0.48) 100%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(14, 13, 11, 0.72) 0%, transparent 45%, rgba(12, 10, 7, 0.88) 100%)",
          }}
        />
        <div className="absolute -right-10 -bottom-10 h-48 w-48 rounded-full bg-[#D5A64E]/18 blur-3xl" />

        {/* Delicate champagne-gold arc waves */}
        <svg
          viewBox="0 0 420 260"
          preserveAspectRatio="none"
          className="absolute right-0 bottom-0 h-56 w-full opacity-70"
        >
          <path
            d="M 90 260 C 175 232, 240 165, 315 110 C 355 82, 392 65, 420 56"
            fill="none"
            stroke="rgba(241, 203, 122, 0.34)"
            strokeWidth="1.2"
          />
          <path
            d="M 140 260 C 215 238, 275 182, 345 135 C 378 112, 402 98, 420 92"
            fill="none"
            stroke="rgba(213, 166, 78, 0.24)"
            strokeWidth="1"
          />
          <path
            d="M 195 260 C 258 242, 315 202, 378 164 C 398 152, 410 144, 420 140"
            fill="none"
            stroke="rgba(213, 166, 78, 0.16)"
            strokeWidth="0.9"
          />
        </svg>
      </div>

      {spotlightEvent ? (
        <>
          <div className="relative z-10 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[rgba(241,203,122,0.28)] bg-[rgba(213,166,78,0.14)] text-[#E8C070]">
                  <CalendarDays className="h-3.5 w-3.5" />
                </span>
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#E6BE70]">
                  Next Event Spotlight
                </span>
              </div>

              <span className="rounded-full border border-[rgba(248,216,151,0.22)] bg-[rgba(255,255,255,0.06)] px-2.5 py-0.5 text-[11px] font-medium text-[#F5EAD3] tabular-nums">
                {hasCapacity
                  ? `${spotlightEvent.remainingSeats ?? 0} seats left`
                  : "Unlimited capacity"}
              </span>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#C8BEA9]">
                  {spotlightEvent.category}
                </span>
                <EventStatusBadge status={spotlightEvent.status} />
              </div>

              <h2 className="line-clamp-2 font-serif text-[1.7rem] leading-[1.12] tracking-[-0.01em] text-[#FAF6EE]">
                {spotlightEvent.title}
              </h2>
            </div>

            <div className="space-y-1.5 text-xs text-[#CEC7B9]">
              <p className="flex items-center gap-2">
                <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#DFB35C]" />
                <span className="truncate">
                  {spotlightEvent.dateLabel} · {spotlightEvent.timeLabel}
                </span>
              </p>
              <p className="flex items-center gap-2">
                {spotlightEvent.modeLabel === "Online" ? (
                  <Globe className="h-3.5 w-3.5 shrink-0 text-[#DFB35C]" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#DFB35C]" />
                )}
                <span className="truncate">{spotlightEvent.venue}</span>
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-5 space-y-4">
            <div className="rounded-xl border border-[rgba(255,246,229,0.12)] bg-[rgba(20,18,14,0.68)] p-3 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C8BEA9]">
                  {hasCapacity ? "Seat utilization" : "Registrations"}
                </span>
                <span className="font-medium text-[#FAF6EE] tabular-nums">
                  {hasCapacity
                    ? `${spotlightEvent.registrations.toLocaleString()} / ${(
                        spotlightEvent.capacity ?? 0
                      ).toLocaleString()} (${utilizationPct}%)`
                    : spotlightEvent.registrations.toLocaleString()}
                </span>
              </div>
              {hasCapacity && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[rgba(255,255,255,0.12)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#C8943B] via-[#E7BD70] to-[#F8D897] transition-[width] duration-500"
                    style={{ width: `${utilizationPct}%` }}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <Link
                href={`/dashboard/events/${spotlightEvent.id}/participants`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5DFD3] transition-colors hover:text-[#F8D897]"
              >
                <Users className="h-3.5 w-3.5 text-[#DFB35C]" />
                <span>Participants</span>
              </Link>

              <Link
                href={`/dashboard/events/${spotlightEvent.id}/edit`}
                className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4D28A] transition-colors hover:text-[#FFE4A8]"
              >
                <span>Open event</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[rgba(241,203,122,0.28)] bg-[rgba(213,166,78,0.14)] text-[#E8C070]">
                <CalendarDays className="h-3.5 w-3.5" />
              </span>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#E6BE70]">
                Next Event Spotlight
              </span>
            </div>

            <div className="space-y-2.5 pt-1">
              <h2 className="font-serif text-[1.9rem] leading-[1.1] tracking-[-0.01em] text-[#FAF6EE]">
                No upcoming events yet
              </h2>
              <p className="max-w-[295px] text-sm leading-relaxed text-[#CFC8BA]">
                Schedule your next summit, workshop, or conference to track live
                seat capacity and registration velocity here.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-6 border-t border-[rgba(255,246,229,0.11)] pt-4">
            <Link
              href="/dashboard/events/new"
              className="group inline-flex items-center gap-2 text-sm font-medium text-[#F4D28A] transition-colors hover:text-[#FFE5AC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7BD70]"
            >
              <span>Create draft event</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
            </Link>
          </div>
        </>
      )}
    </aside>
  );
}
