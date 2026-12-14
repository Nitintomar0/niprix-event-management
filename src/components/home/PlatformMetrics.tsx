"use client";

import { useRef } from "react";
import {
  LayoutTemplate,
  LockKeyhole,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { GoldArcMotifs } from "@/components/home/GoldArcMotifs";

const ARCHITECTURE_PILLARS = [
  {
    icon: LayoutTemplate,
    headline: "3 Curated",
    label: "Landing Page Templates",
  },
  {
    icon: SlidersHorizontal,
    headline: "10 Field Types",
    label: "Validated Dynamic Forms",
  },
  {
    icon: ShieldCheck,
    headline: "Atomic Locks",
    label: "Conflict-Free Seat Capacity",
  },
  {
    icon: LockKeyhole,
    headline: "Multi-Tenant",
    label: "Row-Level Data Isolation",
  },
] as const;

export function PlatformMetrics() {
  const sectionRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();
      const root = sectionRef.current;
      if (!root || reducedMotion) return;

      gsap.fromTo(
        "[data-metric-item]",
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          stagger: 0.09,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: root,
            start: "top 86%",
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
      id="platform-metrics"
      aria-label="Platform architecture highlights"
      className="relative overflow-hidden border-y border-[rgba(216,177,105,0.2)] bg-[#0B0B0A] py-12 text-[#F7F4ED] sm:py-14"
    >
      <GoldArcMotifs
        variant="metrics"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1260px] px-5 sm:px-7 lg:px-8">
        <div className="grid grid-cols-2 divide-y divide-[rgba(216,177,105,0.16)] lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {ARCHITECTURE_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.headline}
                data-metric-item=""
                className="flex items-center gap-4 px-3 py-5 sm:px-6 lg:justify-center lg:py-3"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[rgba(216,177,105,0.26)] bg-[#141310] text-[#D9AD5B]">
                  <Icon className="h-5 w-5" strokeWidth={1.65} />
                </span>
                <div>
                  <p className="font-editorial text-[1.6rem] leading-none tracking-[-0.015em] text-[#F7F4ED] sm:text-[1.85rem]">
                    {item.headline}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-[#C9C4B9]/85 sm:text-[13px]">
                    {item.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
