"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowRight } from "lucide-react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useSmoothScroll } from "@/providers/SmoothScrollProvider";
import { GoldArcMotifs } from "@/components/home/GoldArcMotifs";
import { HeroFeatureStrip } from "@/components/home/HeroFeatureStrip";

export function HomeHero() {
  const heroRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  const { scrollTo } = useSmoothScroll();

  useGSAP(
    () => {
      registerGsapPlugins();
      const root = heroRef.current;
      if (!root || reducedMotion) return;

      const tl = gsap.timeline({
        defaults: { ease: GSAP_DEFAULTS.easeSmooth },
      });

      tl.fromTo(
        "[data-hero-eyebrow]",
        { y: 14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, clearProps: "transform,opacity" },
        0.04
      )
        .fromTo(
          "[data-hero-line]",
          { y: 26, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.75,
            stagger: 0.1,
            clearProps: "transform,opacity",
          },
          0.1
        )
        .fromTo(
          "[data-hero-copy]",
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65, clearProps: "transform,opacity" },
          0.26
        )
        .fromTo(
          "[data-hero-cta]",
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            stagger: 0.08,
            clearProps: "transform,opacity",
          },
          0.34
        )
        .fromTo(
          "[data-hero-photo]",
          { scale: 1.05, opacity: 0.25 },
          {
            scale: 1,
            opacity: 1,
            duration: 1.05,
            clearProps: "transform,opacity",
          },
          0.08
        )
        .fromTo(
          "[data-hero-strip-item]",
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.5,
            stagger: 0.06,
            clearProps: "transform,opacity",
          },
          0.42
        );

      gsap.to("[data-hero-arc]", {
        yPercent: -14,
        ease: "none",
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
    },
    { scope: heroRef, dependencies: [reducedMotion] }
  );

  return (
    <section
      ref={heroRef}
      id="overview"
      className="relative overflow-hidden bg-[#080807] pt-10 pb-10 sm:pt-14 sm:pb-12 lg:pt-18 lg:pb-14"
    >
      {/* Background atmospheric auditorium composition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          data-hero-photo=""
          className="relative ml-auto h-[58%] w-full lg:h-[88%] lg:w-[66%]"
        >
          <Image
            src="/images/hero-stage-gold.jpg"
            alt="Champagne-gold illuminated keynote auditorium filled with event attendees"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 66vw"
            className="object-cover object-center lg:object-right"
          />
          {/* Smooth obsidian feathering into left text zone and bottom strip */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, #080807 0%, rgba(8,8,7,0.88) 18%, rgba(8,8,7,0.34) 48%, rgba(8,8,7,0.18) 100%)",
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(8,8,7,0.52) 0%, rgba(8,8,7,0) 28%, rgba(8,8,7,0.72) 82%, #080807 100%)",
            }}
          />
        </div>

        {/* Restrained champagne radial illumination behind headline edge */}
        <div
          className="absolute -left-24 top-10 h-[380px] w-[480px] rounded-full opacity-35 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(201,154,69,0.22) 0%, rgba(8,8,7,0) 70%)",
          }}
        />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto w-full max-w-[1260px] px-5 sm:px-7 lg:px-8">
        <div className="max-w-[630px] pt-4 sm:pt-6 lg:pt-8">
          <div
            data-hero-eyebrow=""
            className="mb-5 flex items-center gap-3"
          >
            <span
              aria-hidden="true"
              className="h-px w-8 bg-[#C99A45]"
            />
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D9AD5B]">
              All-in-One Event Management Platform
            </span>
          </div>

          <h1 className="font-editorial text-[2.75rem] leading-[1.01] tracking-[-0.02em] text-[#F7F4ED] sm:text-[3.75rem] lg:text-[4.35rem]">
            <span data-hero-line="" className="block">
              Plan, Manage &amp; Deliver
            </span>
            <span
              data-hero-line=""
              className="mt-1 block pr-2 italic text-[#E6BC67]"
            >
              Extraordinary Events.
            </span>
          </h1>

          <p
            data-hero-copy=""
            className="mt-6 max-w-[520px] text-[15.5px] leading-[1.7] text-[#C9C4B9] sm:text-[16.5px]"
          >
            Create tailored event landing pages, manage custom registrations,
            organize free ticket categories, engage attendees, and measure event
            performance — all from one streamlined workspace.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            <Link
              href="/dashboard"
              data-hero-cta=""
              className="home-gold-cta inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full px-7 text-[14px] font-semibold sm:w-auto"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <a
              href="#features"
              data-hero-cta=""
              onClick={(event) => {
                event.preventDefault();
                scrollTo("#features", { offset: -74 });
              }}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[rgba(216,177,105,0.34)] bg-[#141310]/85 px-6 text-[14px] font-medium text-[#F7F4ED] backdrop-blur-sm transition-colors hover:border-[#D9AD5B] hover:bg-[#1C1A15] sm:w-auto"
            >
              <span>Explore Features</span>
              <ArrowDownRight className="h-4 w-4 text-[#D9AD5B]" />
            </a>
          </div>
        </div>

        <HeroFeatureStrip />
      </div>

      {/* Decorative champagne wave along lower hero edge */}
      <div
        data-hero-arc=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 w-full"
      >
        <GoldArcMotifs
          variant="hero"
          className="h-20 w-full opacity-75 sm:h-28"
        />
      </div>
    </section>
  );
}
