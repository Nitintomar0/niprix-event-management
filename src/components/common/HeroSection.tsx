"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowRight, CalendarDays, MapPin, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MotionFadeIn,
  MotionPressable,
} from "@/components/animations/MotionPrimitives";
import { SplitTextReveal } from "@/components/animations/SplitTextReveal";
import { Container } from "@/components/layout/Container";
import { HERO_HIGHLIGHTS } from "@/constants/preview";
import { useSmoothScroll } from "@/providers/SmoothScrollProvider";

export function HeroSection() {
  const { scrollTo } = useSmoothScroll();

  return (
    <section
      id="overview"
      className="relative overflow-hidden border-b border-[var(--border-subtle)] pt-14 pb-18 sm:pt-20 sm:pb-24 lg:pt-24 lg:pb-28"
    >
      {/* Subtle ivory-to-cobalt wash & architectural grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: "var(--gradient-blue-wash)" }}
      />
      <div
        aria-hidden="true"
        className="bg-architectural-grid pointer-events-none absolute inset-0 opacity-75 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_35%,transparent_100%)]"
      />

      <Container className="relative z-10">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Editorial Headline & Primary Navigation */}
          <div className="lg:col-span-7">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <Badge variant="blue" className="text-[11px] font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-coral-500" />
                NIPRIX Event Management
              </Badge>
              <span className="font-serif text-base italic text-[var(--text-secondary)]">
                For conferences, forums &amp; curated gatherings
              </span>
            </div>

            <SplitTextReveal
              as="h1"
              variant="words"
              triggerOnMount
              delay={0.08}
              className="text-4xl font-semibold leading-[1.06] tracking-tight text-ink-900 sm:text-5xl lg:text-[3.5rem]"
            >
              Event operations designed with editorial clarity.
            </SplitTextReveal>

            <MotionFadeIn delay={0.22}>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                NIPRIX Event Management brings refined attendee landing pages and calm,
                high-density organizer workflows together in one unified
                workspace—from pass tiers and venue tracks to live check-in
                rosters.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <MotionPressable>
                  <Button variant="primary" size="lg" asChild>
                    <Link href="/dashboard">
                      Open Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </MotionPressable>

                <MotionPressable>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => scrollTo("#workflow", { offset: -76 })}
                  >
                    Explore Workflow
                    <ArrowDownRight className="h-4 w-4" />
                  </Button>
                </MotionPressable>
              </div>

              <dl className="mt-10 grid grid-cols-1 gap-4 border-t border-[var(--border-subtle)] pt-6 sm:grid-cols-3">
                {HERO_HIGHLIGHTS.map((item) => (
                  <div key={item.label}>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                      {item.label}
                    </dt>
                    <dd className="mt-1 font-display text-sm font-semibold text-ink-900">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </MotionFadeIn>
          </div>

          {/* Right Column: Dual-Surface Editorial Product Preview */}
          <div className="lg:col-span-5">
            <MotionFadeIn delay={0.18}>
              <div className="relative rounded-2xl border border-[var(--border-default)] bg-surface p-3 shadow-[var(--shadow-lg)]">
                {/* Editorial Public Event Card */}
                <div
                  className="relative overflow-hidden rounded-xl p-6 text-white sm:p-7"
                  style={{ backgroundImage: "var(--gradient-navy-panel)" }}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1"
                    style={{ backgroundImage: "var(--gradient-accent-bar)" }}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-ivory/75">
                      Featured Program
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-ivory">
                      <span className="h-1.5 w-1.5 rounded-full bg-coral-500" />
                      Registration Open
                    </span>
                  </div>

                  <div className="mt-6">
                    <p className="font-serif text-3xl leading-[1.08] tracking-normal text-white sm:text-[2.1rem]">
                      Apex Systems Summit{" "}
                      <span className="italic text-cobalt-200">2026</span>
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-ivory/75">
                      Four tracks across architecture, platform engineering, and
                      executive roundtables.
                    </p>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3 border-y border-white/10 py-3.5 text-xs">
                    <div className="flex items-center gap-2 text-ivory/90">
                      <CalendarDays className="h-3.5 w-3.5 text-cobalt-200" />
                      <span>Dec 14 – 16, 2026</span>
                    </div>
                    <div className="flex items-center gap-2 text-ivory/90">
                      <MapPin className="h-3.5 w-3.5 text-coral-500" />
                      <span>San Francisco, CA</span>
                    </div>
                  </div>

                  {/* Embedded Mini Organizer Allocation Strip */}
                  <div className="mt-5 rounded-xl border border-white/12 bg-white/8 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-ivory/80">
                        <Users className="h-3.5 w-3.5 text-cobalt-200" />
                        Confirmed Capacity
                      </span>
                      <span className="font-semibold text-white tabular-nums">
                        1,840 / 2,000 (92%)
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div className="h-full w-[92%] rounded-full bg-coral-500" />
                    </div>
                    <div className="mt-3 flex items-center justify-between text-[11px] text-ivory/70">
                      <span>Executive · Standard · Speaker</span>
                      <Link
                        href="/dashboard/events"
                        className="font-medium text-cobalt-200 underline-offset-4 hover:underline"
                      >
                        Inspect in workspace →
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </MotionFadeIn>
          </div>
        </div>
      </Container>
    </section>
  );
}
