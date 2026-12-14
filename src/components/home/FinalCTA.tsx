"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, LogIn } from "lucide-react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { GoldArcMotifs } from "@/components/home/GoldArcMotifs";

export function FinalCTA() {
  const sectionRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();
      const root = sectionRef.current;
      if (!root || reducedMotion) return;

      gsap.fromTo(
        "[data-final-cta-item]",
        { y: 22, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.78,
          stagger: 0.1,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: root,
            start: "top 84%",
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
      className="relative overflow-hidden bg-[#080807] py-20 text-[#F7F4ED] sm:py-24 lg:py-28"
    >
      {/* Sweeping champagne gold arcs across both sides */}
      <GoldArcMotifs
        variant="cta"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
      />

      {/* Restrained warm glow behind central headline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(201,154,69,0.28) 0%, rgba(8,8,7,0) 70%)",
        }}
      />

      <div className="relative z-10 mx-auto w-full max-w-[900px] px-5 text-center sm:px-7">
        <h2
          data-final-cta-item=""
          className="font-editorial text-[2.45rem] leading-[1.05] tracking-[-0.02em] text-[#F7F4ED] sm:text-[3.3rem] lg:text-[3.75rem]"
        >
          Ready to create your{" "}
          <span className="pr-2 italic text-[#E6BC67]">next great event?</span>
        </h2>

        <p
          data-final-cta-item=""
          className="mx-auto mt-4 max-w-xl text-[15.5px] leading-[1.7] text-[#C9C4B9] sm:text-[16.5px]"
        >
          Bring your event landing pages, custom registrations, ticket
          categories, and attendee operations together with NIPRIX.
        </p>

        <div
          data-final-cta-item=""
          className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row sm:gap-4"
        >
          <Link
            href="/signup"
            className="home-gold-cta inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-7 text-[14px] font-semibold sm:w-auto"
          >
            <span>Create Organization</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/login"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[rgba(216,177,105,0.34)] bg-[#141310] px-7 text-[14px] font-medium text-[#F7F4ED] transition-colors hover:border-[#D9AD5B] hover:bg-[#1C1A15] sm:w-auto"
          >
            <LogIn className="h-4 w-4 text-[#D9AD5B]" />
            <span>Sign In</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
