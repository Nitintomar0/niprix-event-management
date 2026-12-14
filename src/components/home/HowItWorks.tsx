"use client";

import { useRef } from "react";
import { ArrowRight, BarChart3, CalendarPlus, Users } from "lucide-react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";

const WORKFLOW_STEPS = [
  {
    number: "01",
    icon: CalendarPlus,
    title: "Create Event",
    description:
      "Set up schedule, venue or meeting link, capacity limits, and personalize your event landing page.",
  },
  {
    number: "02",
    icon: Users,
    title: "Manage & Engage",
    description:
      "Configure custom registration fields, define free ticket categories, and publish your public event URL.",
  },
  {
    number: "03",
    icon: BarChart3,
    title: "Track & Grow",
    description:
      "Monitor registrations in real time, inspect submitted participant responses, and export safe CSV rosters.",
  },
] as const;

export function HowItWorks() {
  const sectionRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();
      const root = sectionRef.current;
      if (!root || reducedMotion) return;

      gsap.fromTo(
        "[data-workflow-head]",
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
        "[data-workflow-card]",
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          stagger: 0.12,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-workflow-grid]",
            start: "top 85%",
            once: true,
          },
        }
      );
    },
    { scope: sectionRef, dependencies: [reducedMotion] }
  );

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      className="relative overflow-hidden bg-[#F3F0E7] py-16 text-[#17253B] sm:py-22"
    >
      <div className="mx-auto w-full max-w-[1260px] px-5 sm:px-7 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-10">
          {/* Left: Editorial Section Heading */}
          <div className="lg:col-span-4">
            <div data-workflow-head="" className="mb-3.5 flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-8 bg-[#B88A3B]" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B88A3B]">
                How It Works
              </span>
            </div>

            <h2
              data-workflow-head=""
              className="font-editorial text-[2.35rem] leading-[1.06] tracking-[-0.02em] text-[#17253B] sm:text-[2.85rem]"
            >
              Get started in{" "}
              <span className="mt-0.5 block pr-2 italic text-[#B88A3B]">
                3 simple steps.
              </span>
            </h2>
          </div>

          {/* Right: 3 Connected Workflow Cards */}
          <div
            data-workflow-grid=""
            className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5 lg:col-span-8"
          >
            {WORKFLOW_STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.number} className="relative flex items-stretch">
                  <article
                    data-workflow-card=""
                    className="group relative flex w-full flex-col rounded-2xl border border-[rgba(184,138,59,0.24)] bg-[#FAF8F2] p-6 shadow-[0_14px_34px_-22px_rgba(23,37,59,0.16)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#B88A3B]/55"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#DFB768] to-[#B88A3B] text-xs font-bold text-[#151109]">
                        {step.number}
                      </span>
                      <Icon
                        className="h-5 w-5 text-[#B88A3B] transition-transform duration-300 group-hover:scale-105"
                        strokeWidth={1.7}
                      />
                    </div>

                    <h3 className="mt-5 text-[16.5px] font-semibold tracking-tight text-[#17253B]">
                      {step.title}
                    </h3>

                    <p className="mt-2 text-[13.5px] leading-relaxed text-[#60646C]">
                      {step.description}
                    </p>
                  </article>

                  {/* Connector arrow on desktop between steps */}
                  {index < WORKFLOW_STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-4 top-1/2 z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[rgba(184,138,59,0.28)] bg-[#F3F0E7] text-[#B88A3B] md:flex"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
