"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { BarChart3, Calendar, Users, type LucideIcon } from "lucide-react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { BrandLogo } from "@/components/common/BrandLogo";

export type AuthPanelVariant = "signup" | "login" | "onboarding";

interface FeatureItem {
  icon: LucideIcon;
  title: string;
  description: string;
}

const SIGNUP_FEATURES: FeatureItem[] = [
  {
    icon: Calendar,
    title: "Create & manage events",
    description: "From planning to successful execution.",
  },
  {
    icon: Users,
    title: "Branded attendee experience",
    description: "Custom event pages and seamless registration.",
  },
  {
    icon: BarChart3,
    title: "Registrations & insights",
    description: "Track participants, engagement and growth.",
  },
];

const LOGIN_FEATURES: FeatureItem[] = [
  {
    icon: Calendar,
    title: "Manage your events",
    description: "Coordinate schedules, venues and publishing.",
  },
  {
    icon: Users,
    title: "Track participants",
    description: "Monitor registrations and attendee check-ins.",
  },
  {
    icon: BarChart3,
    title: "Grow your event experiences",
    description: "Turn insights into higher turnout.",
  },
];

interface AuthBrandPanelProps {
  variant?: AuthPanelVariant;
}

export function AuthBrandPanel({ variant = "signup" }: AuthBrandPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  const features = variant === "login" ? LOGIN_FEATURES : SIGNUP_FEATURES;

  useGSAP(
    () => {
      registerGsapPlugins();
      const root = panelRef.current;
      if (!root || reducedMotion) return;

      const tl = gsap.timeline({
        defaults: { ease: GSAP_DEFAULTS.easeSmooth },
      });

      tl.fromTo(
        "[data-auth-logo]",
        { y: 10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, clearProps: "transform,opacity" },
        0
      )
        .fromTo(
          "[data-auth-pill]",
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.45, clearProps: "transform,opacity" },
          0.06
        )
        .fromTo(
          "[data-auth-headline]",
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            stagger: 0.08,
            clearProps: "transform,opacity",
          },
          0.1
        )
        .fromTo(
          "[data-auth-feature]",
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.5,
            stagger: 0.08,
            clearProps: "transform,opacity",
          },
          0.22
        )
        .fromTo(
          "[data-auth-photo]",
          { scale: 1.045, opacity: 0.45 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.9,
            clearProps: "transform,opacity",
          },
          0.12
        );
    },
    { scope: panelRef, dependencies: [variant, reducedMotion] }
  );

  return (
    <aside
      ref={panelRef}
      className="relative flex w-full flex-col justify-between overflow-hidden bg-[#101B38] text-white lg:min-h-dvh lg:w-[41.5%] lg:shrink-0 xl:w-[42%]"
    >
      {/* Deep navy, indigo, violet & warm peach/copper curved gradients matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(156deg, #101B38 0%, #18264A 48%, #28294C 82%, #131F40 100%)",
          }}
        />

        {/* Sweeping translucent royal-indigo upper-right ribbon */}
        <div
          className="absolute -right-28 -top-24 h-[520px] w-[420px] rounded-full opacity-70 blur-[2px]"
          style={{
            background:
              "radial-gradient(ellipse at 35% 40%, rgba(56, 74, 176, 0.44) 0%, rgba(40, 41, 76, 0.16) 62%, transparent 80%)",
          }}
        />

        {/* Warm peach-copper vertical halo along right curved seam */}
        <div
          className="absolute -right-24 top-[14%] h-[540px] w-[300px] rounded-full opacity-60 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(185, 141, 114, 0.46) 0%, rgba(40, 41, 76, 0.16) 58%, transparent 80%)",
          }}
        />

        {/* Crisp sculptural bezier rim arcs echoing screenshot geometry */}
        <svg
          viewBox="0 0 600 900"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full opacity-45"
        >
          <path
            d="M 465 -30 C 285 215, 295 555, 575 885"
            fill="none"
            stroke="url(#niprixAuthArcStroke)"
            strokeWidth="1.5"
          />
          <path
            d="M 525 -20 C 370 220, 370 530, 610 850"
            fill="none"
            stroke="url(#niprixAuthArcSecondary)"
            strokeWidth="1"
          />
          <defs>
            <linearGradient
              id="niprixAuthArcStroke"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor="#93A6F4" stopOpacity="0.45" />
              <stop offset="52%" stopColor="#E6B293" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#6D83EC" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient
              id="niprixAuthArcSecondary"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor="#F5EAE0" stopOpacity="0.2" />
              <stop offset="55%" stopColor="#B98D72" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#28294C" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Top & Middle Content */}
      <div className="relative z-10 px-5 pb-5 pt-5 sm:px-9 sm:pt-8 lg:px-10 lg:pb-4 lg:pt-8 xl:px-12">
        <div data-auth-logo="">
          <Link
            href="/"
            aria-label="NIPRIX Event Management homepage"
            className="inline-flex rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <BrandLogo tone="light" size="lg" className="hidden sm:inline-flex" />
            <BrandLogo tone="light" size="md" className="sm:hidden" />
          </Link>
        </div>

        <div className="mt-5 lg:mt-7">
          <span
            data-auth-pill=""
            className="inline-flex items-center rounded-full border border-[#B98D72]/35 bg-[#705560]/35 px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#F1E8E0] backdrop-blur-xs"
          >
            Event Management Platform
          </span>

          {variant === "signup" && (
            <>
              <h1
                data-auth-headline=""
                className="mt-4 font-serif text-[2.2rem] font-normal leading-[0.98] tracking-[-0.02em] text-white sm:text-[2.7rem] lg:mt-5 lg:text-[3.3rem] xl:text-[3.6rem]"
              >
                Create your
                <span className="block">organization</span>
              </h1>
              <p
                data-auth-headline=""
                className="mt-3 font-sans text-[15.5px] font-medium leading-[1.35] text-[#EDF0F8] sm:text-[18px] lg:text-[19.5px]"
              >
                and run remarkable events with
                <span className="mt-0.5 block font-bold tracking-tight text-[#D69B78]">
                  NIPRIX.
                </span>
              </p>
            </>
          )}

          {variant === "login" && (
            <>
              <h1
                data-auth-headline=""
                className="mt-4 font-serif text-[2.2rem] font-normal leading-[1.0] tracking-[-0.02em] text-white sm:text-[2.7rem] lg:mt-5 lg:text-[3.25rem] xl:text-[3.5rem]"
              >
                Welcome back to
                <span className="block">your workspace</span>
              </h1>
              <p
                data-auth-headline=""
                className="mt-3 font-sans text-[15.5px] font-medium leading-[1.35] text-[#EDF0F8] sm:text-[18px] lg:text-[19.5px]"
              >
                Manage remarkable events with
                <span className="mt-0.5 block font-bold tracking-tight text-[#D69B78]">
                  NIPRIX.
                </span>
              </p>
            </>
          )}

          {variant === "onboarding" && (
            <>
              <h1
                data-auth-headline=""
                className="mt-4 font-serif text-[2.15rem] font-normal leading-[1.02] tracking-[-0.02em] text-white sm:text-[2.6rem] lg:mt-5 lg:text-[3.1rem]"
              >
                Complete your{" "}
                <span className="text-[#D69B78]">NIPRIX</span> profile
              </h1>
              <p
                data-auth-headline=""
                className="mt-3 max-w-md text-[14px] leading-relaxed text-[#C7D0E4]"
              >
                Your email is verified and your organization profile is ready.
                Add your organization logo to enter your workspace.
              </p>
            </>
          )}

          {/* Three vertically stacked feature rows (visible on tablet/desktop; compact form-first flow on mobile) */}
          <ul className="mt-6 hidden space-y-4 sm:block lg:mt-7 lg:space-y-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <li
                  key={feature.title}
                  data-auth-feature=""
                  className="flex items-start gap-3.5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#202B4F]/80 text-[#E5ECFA] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className="font-sans text-[14px] font-semibold leading-tight text-white">
                      {feature.title}
                    </p>
                    <p className="mt-0.5 text-[12.5px] leading-snug text-[#BAC3D8]">
                      {feature.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Bottom Curved Auditorium Stage Image (desktop only so mobile keeps forms above fold) */}
      <div
        data-auth-photo=""
        className="relative z-10 mt-auto hidden h-[230px] w-full overflow-hidden lg:block xl:h-[260px]"
      >
        {/* Convex curved top mask matching the attached reference silhouette */}
        <svg
          viewBox="0 0 600 84"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[72px] w-full"
        >
          <path
            d="M 0 0 L 600 0 L 600 84 C 445 14, 180 -6, 0 36 Z"
            fill="#1D2647"
          />
          <path
            d="M 0 36 C 180 -6, 445 14, 600 84"
            fill="none"
            stroke="url(#niprixStageCurveRim)"
            strokeWidth="1.75"
          />
          <defs>
            <linearGradient id="niprixStageCurveRim" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#8AA0FF" stopOpacity="0.45" />
              <stop offset="52%" stopColor="#E6B293" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FAF8F2" stopOpacity="0.55" />
            </linearGradient>
          </defs>
        </svg>

        <Image
          src="/images/event-auditorium.jpg"
          alt="Keynote conference auditorium with stage armchairs and seated audience"
          fill
          sizes="(min-width: 1024px) 42vw, 100vw"
          className="object-cover object-center"
          priority
        />

        {/* Subtle violet/indigo & warm stage lighting harmonization matching reference */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              "linear-gradient(145deg, rgba(24,38,74,0.44) 0%, rgba(72,56,128,0.28) 54%, rgba(185,141,114,0.2) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              "linear-gradient(180deg, rgba(16,27,56,0.38) 0%, rgba(16,27,56,0.06) 45%, rgba(16,27,56,0.62) 100%)",
          }}
        />
      </div>
    </aside>
  );
}
