"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { BarChart3, Calendar, Users, type LucideIcon } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { MOTION_TRANSITION } from "@/lib/motion";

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
  const features = variant === "login" ? LOGIN_FEATURES : SIGNUP_FEATURES;

  return (
    <aside className="relative flex w-full flex-col justify-between overflow-hidden bg-[#10192A] text-white lg:min-h-dvh lg:w-[42%] lg:shrink-0">
      {/* Subtle architectural dark-navy, indigo & warm-coral curved gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(158deg, #16233B 0%, #10192A 54%, #0C1322 100%)",
          }}
        />
        {/* Sweeping translucent indigo curve */}
        <div
          className="absolute -right-28 -top-24 h-[520px] w-[420px] rounded-full opacity-55 blur-[2px]"
          style={{
            background:
              "radial-gradient(ellipse at 35% 40%, rgba(70, 91, 197, 0.38) 0%, rgba(28, 43, 75, 0.12) 60%, transparent 78%)",
          }}
        />
        {/* Warm subtle coral-amber ambient edge wash matching reference */}
        <div
          className="absolute -right-16 top-[22%] h-[460px] w-[260px] rounded-full opacity-45 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(199, 123, 89, 0.34) 0%, rgba(70, 91, 197, 0.14) 55%, transparent 78%)",
          }}
        />
        {/* Crisp subtle architectural arc line */}
        <svg
          viewBox="0 0 600 900"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full opacity-25"
        >
          <path
            d="M 480 -40 C 310 220, 320 560, 560 880"
            fill="none"
            stroke="url(#niprixArcStroke)"
            strokeWidth="1.5"
          />
          <defs>
            <linearGradient id="niprixArcStroke" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8AA0FF" stopOpacity="0.45" />
              <stop offset="52%" stopColor="#E69E7A" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#465BC5" stopOpacity="0.1" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Top & Middle Content */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={MOTION_TRANSITION.smooth}
        className="relative z-10 px-6 pb-6 pt-6 sm:px-9 sm:pt-8 lg:px-10 lg:pb-4 lg:pt-9 xl:px-12"
      >
        <Link
          href="/"
          aria-label="NIPRIX Event Management homepage"
          className="inline-flex rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <BrandLogo tone="light" size="lg" />
        </Link>

        {/* Compact mobile layout hides the large editorial section & stage image */}
        <div className="mt-5 lg:mt-8">
          <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#EDE7DF] backdrop-blur-xs">
            Event Management Platform
          </span>

          {variant === "signup" && (
            <>
              <h1 className="mt-4 font-serif text-[2.25rem] font-normal leading-[1.03] tracking-[-0.02em] text-white sm:text-[2.65rem] lg:mt-5 lg:text-[3.1rem] xl:text-[3.35rem]">
                Create your
                <span className="block">organization</span>
              </h1>
              <p className="mt-2 font-sans text-[17px] font-medium leading-snug text-white/95 sm:text-[19px] lg:text-[20px]">
                and run remarkable events with{" "}
                <span className="bg-gradient-to-r from-[#F0A47E] via-[#E58C64] to-[#C77B59] bg-clip-text font-semibold text-transparent">
                  NIPRIX.
                </span>
              </p>
              <p className="mt-2.5 max-w-md text-[13.5px] leading-relaxed text-[#BCC5D8]">
                Set up your organization, create events, and deliver exceptional
                attendee experiences — all in one place.
              </p>
            </>
          )}

          {variant === "login" && (
            <>
              <h1 className="mt-4 font-serif text-[2.25rem] font-normal leading-[1.05] tracking-[-0.02em] text-white sm:text-[2.65rem] lg:mt-5 lg:text-[3.1rem] xl:text-[3.35rem]">
                Welcome back to{" "}
                <span className="bg-gradient-to-r from-[#F0A47E] via-[#E58C64] to-[#C77B59] bg-clip-text text-transparent">
                  NIPRIX
                </span>
              </h1>
              <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-[#BCC5D8]">
                Your events, registrations and attendee experiences — all in one
                workspace.
              </p>
            </>
          )}

          {variant === "onboarding" && (
            <>
              <h1 className="mt-4 font-serif text-[2.2rem] font-normal leading-[1.05] tracking-[-0.02em] text-white sm:text-[2.55rem] lg:mt-5 lg:text-[3rem]">
                Complete your{" "}
                <span className="bg-gradient-to-r from-[#F0A47E] via-[#E58C64] to-[#C77B59] bg-clip-text text-transparent">
                  NIPRIX
                </span>{" "}
                profile
              </h1>
              <p className="mt-3 max-w-md text-[14px] leading-relaxed text-[#BCC5D8]">
                Your email is verified and your organization workspace is ready.
                Add your organization logo to enter your dashboard.
              </p>
            </>
          )}

          {/* Three concise feature rows (full list on tablet/desktop, compact summary on small mobile) */}
          <ul className="mt-5 hidden space-y-3.5 sm:block lg:mt-6 lg:space-y-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.title} className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/14 bg-white/[0.08] text-[#DCE4F9] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className="font-display text-[14px] font-semibold leading-tight text-white">
                      {feature.title}
                    </p>
                    <p className="mt-0.5 text-[12.5px] leading-snug text-[#AEB8CC]">
                      {feature.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </motion.div>

      {/* Bottom Cinematic Curved Event Auditorium Photograph (desktop only for clean mobile above-fold UX) */}
      <div className="relative z-10 mt-auto hidden h-[215px] w-full overflow-hidden lg:block xl:h-[245px]">
        {/* Curved top arch SVG boundary */}
        <svg
          viewBox="0 0 600 64"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-14 w-full"
        >
          <path
            d="M 0 0 L 600 0 L 600 60 C 430 6, 175 -2, 0 28 Z"
            fill="#10192A"
          />
          <path
            d="M 0 28 C 175 -2, 430 6, 600 60"
            fill="none"
            stroke="url(#niprixStageRim)"
            strokeWidth="1.5"
          />
          <defs>
            <linearGradient id="niprixStageRim" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6D83EC" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#E69E7A" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.35" />
            </linearGradient>
          </defs>
        </svg>

        <Image
          src="/images/event-auditorium.jpg"
          alt="Conference auditorium stage illuminated with deep blue and warm coral lighting"
          fill
          sizes="(min-width: 1024px) 42vw, 100vw"
          className="object-cover object-center"
          priority
        />

        {/* Smooth navy gradient overlay melting photo into left panel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              "linear-gradient(180deg, rgba(16,25,42,0.42) 0%, rgba(16,25,42,0.12) 45%, rgba(16,25,42,0.58) 100%)",
          }}
        />
      </div>
    </aside>
  );
}
