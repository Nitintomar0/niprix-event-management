"use client";

import { useRef, useState } from "react";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  LayoutTemplate,
  Users,
} from "lucide-react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { SplitTextReveal } from "@/components/animations/SplitTextReveal";
import { cn } from "@/lib/utils";

const PLATFORM_PRINCIPLES = [
  {
    id: "presentation",
    icon: LayoutTemplate,
    eyebrow: "Public Event Pages",
    title: "Clear event presentation",
    description:
      "Structure your narrative with reorderable About, Schedule, Speakers, Sponsors, Venue, FAQ, and Contact sections alongside curated templates and custom typography.",
    tag: "Landing Page Builder",
  },
  {
    id: "registration",
    icon: ClipboardCheck,
    eyebrow: "Dynamic Forms & Tiers",
    title: "Flexible registration rules",
    description:
      "Combine 10 field types — including private attachment uploads — with category capacity limits, registration windows, and atomic duplicate prevention.",
    tag: "Registration Engine",
  },
  {
    id: "operations",
    icon: Users,
    eyebrow: "Roster & Answers",
    title: "Organized attendee management",
    description:
      "Search filtered participant rosters by event, category, or date range, inspect preserved form snapshots, issue QR confirmation passes, and export CSV safely.",
    tag: "Participant Workspace",
  },
  {
    id: "insights",
    icon: BarChart3,
    eyebrow: "Organizer Visibility",
    title: "Actionable event insights",
    description:
      "Follow 14-day registration activity, remaining pass availability across categories, and email outbox delivery statuses inside one unified workspace.",
    tag: "Analytics & Outbox",
  },
] as const;

export function TrustSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();
      const root = sectionRef.current;
      if (!root || reducedMotion) return;

      gsap.fromTo(
        "[data-trust-head]",
        { y: 20, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.7,
          stagger: 0.08,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: root,
            start: "top 82%",
            once: true,
          },
        }
      );

      gsap.fromTo(
        "[data-trust-card]",
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          stagger: 0.1,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-trust-grid]",
            start: "top 85%",
            once: true,
          },
        }
      );
    },
    { scope: sectionRef, dependencies: [reducedMotion] }
  );

  const handleStep = (delta: number) => {
    setHighlightedIdx(
      (prev) =>
        (prev + delta + PLATFORM_PRINCIPLES.length) %
        PLATFORM_PRINCIPLES.length
    );
  };

  return (
    <section
      ref={sectionRef}
      id="platform-trust"
      className="relative overflow-hidden bg-[#F3F0E7] py-18 text-[#17253B] sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1260px] px-5 sm:px-7 lg:px-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <div data-trust-head="" className="mb-3.5 flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-8 bg-[#B88A3B]" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B88A3B]">
                Built for Organizers
              </span>
            </div>

            <SplitTextReveal
              as="h2"
              variant="words"
              className="font-editorial text-[2.35rem] leading-[1.06] tracking-[-0.02em] text-[#17253B] sm:text-[3rem]"
            >
              What organizers look for in an event platform.
            </SplitTextReveal>
          </div>

          <div
            data-trust-head=""
            className="flex items-center gap-2.5 self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Highlight previous capability"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[rgba(184,138,59,0.3)] bg-[#FAF8F2] text-[#17253B] transition-colors hover:border-[#B88A3B] hover:text-[#B88A3B]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Highlight next capability"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[rgba(184,138,59,0.3)] bg-[#FAF8F2] text-[#17253B] transition-colors hover:border-[#B88A3B] hover:text-[#B88A3B]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          data-trust-grid=""
          className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4"
        >
          {PLATFORM_PRINCIPLES.map((item, idx) => {
            const Icon = item.icon;
            const isHighlighted = idx === highlightedIdx;
            return (
              <article
                key={item.id}
                data-trust-card=""
                onMouseEnter={() => setHighlightedIdx(idx)}
                className={cn(
                  "flex flex-col justify-between rounded-2xl border bg-[#FAF8F2] p-6 transition-all duration-300",
                  isHighlighted
                    ? "border-[#B88A3B]/65 shadow-[0_18px_42px_-20px_rgba(184,138,59,0.28)]"
                    : "border-[rgba(184,138,59,0.22)] shadow-[0_12px_28px_-22px_rgba(23,37,59,0.16)]"
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[rgba(184,138,59,0.26)] bg-[#F3F0E7] text-[#B88A3B]">
                      <Icon className="h-4.5 w-4.5" strokeWidth={1.7} />
                    </span>
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#B88A3B]">
                      {item.eyebrow}
                    </span>
                  </div>

                  <h3 className="mt-5 font-editorial text-[1.55rem] leading-[1.15] tracking-[-0.015em] text-[#17253B]">
                    {item.title}
                  </h3>

                  <p className="mt-3 text-[13.5px] leading-[1.68] text-[#60646C]">
                    {item.description}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[rgba(184,138,59,0.18)] pt-4">
                  <span className="text-xs font-semibold text-[#17253B]">
                    {item.tag}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-1.5 w-1.5 rounded-full transition-colors",
                      isHighlighted ? "bg-[#B88A3B]" : "bg-[rgba(184,138,59,0.3)]"
                    )}
                  />
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
