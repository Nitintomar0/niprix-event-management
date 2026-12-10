import Link from "next/link";
import { ArrowRight, Check, MapPin, QrCode, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ImageReveal } from "@/components/animations/ImageReveal";
import { ScrollReveal } from "@/components/animations/ScrollReveal";
import { SplitTextReveal } from "@/components/animations/SplitTextReveal";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";

const EXPERIENCE_POINTS = [
  "Editorial Instrument Serif event titles paired with crisp schedule details",
  "Clear pass tier visibility across Executive, Standard, and Speaker tracks",
  "Unique cryptographic pass serials designed for rapid gate verification",
  "Seamless visual continuity between public pages and organizer tools",
] as const;

export function ShowcaseEditorial() {
  return (
    <>
      <Section id="landing-experience" spacing="md">
        <Container>
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Public Event Experience
              </p>
              <SplitTextReveal
                as="h2"
                variant="lines"
                className="text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl"
              >
                Invitation pages and credentials your guests remember.
              </SplitTextReveal>
              <ScrollReveal direction="up" distance={20} delay={0.08}>
                <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
                  Great events start before doors open. NIPRIX Event Management
                  pairs restrained editorial event landing pages with tactile
                  delegate credentials—without generic template clutter.
                </p>

                <ul className="mt-6 space-y-3">
                  {EXPERIENCE_POINTS.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-[var(--text-secondary)]"
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cobalt-50 text-cobalt-700">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </ScrollReveal>
            </div>

            <div className="lg:col-span-7">
              <ImageReveal
                variant="curtain-up"
                className="rounded-2xl border border-[var(--border-default)] bg-ink-950 shadow-[var(--shadow-lg)]"
              >
                <div
                  data-image-reveal-media
                  className="relative overflow-hidden p-6 sm:p-9"
                  style={{ backgroundImage: "var(--gradient-navy-panel)" }}
                >
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <defs>
                      <pattern
                        id="niprix-blueprint"
                        width="44"
                        height="44"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M 44 0 L 0 0 0 44"
                          fill="none"
                          stroke="#98A7EA"
                          strokeWidth="0.6"
                        />
                      </pattern>
                    </defs>
                    <rect
                      width="100%"
                      height="100%"
                      fill="url(#niprix-blueprint)"
                    />
                  </svg>

                  <div className="relative z-10 flex flex-col gap-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Badge
                        variant="outline"
                        className="border-white/15 bg-white/10 text-[11px] text-ivory"
                      >
                        <Sparkles className="h-3 w-3 text-coral-500" />
                        Public Page &amp; Pass Preview
                      </Badge>
                      <span className="text-xs font-medium text-ivory/75">
                        niprix.events / apex-2026
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
                      <div className="rounded-xl border border-white/15 bg-ivory-soft p-5 text-ink-900 shadow-[var(--shadow-md)] sm:col-span-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                            Delegate Credential
                          </span>
                          <span className="h-2 w-2 rounded-full bg-coral-500" />
                        </div>
                        <p className="mt-4 font-serif text-2xl leading-tight text-ink-900">
                          Apex Systems Summit
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                          <MapPin className="h-3.5 w-3.5 text-cobalt-600" />
                          Moscone West · San Francisco
                        </p>

                        <div className="mt-6 flex items-end justify-between border-t border-[var(--border-subtle)] pt-4">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                              Executive Pass
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-ink-900 tabular-nums">
                              CDN-26-8410
                            </p>
                          </div>
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-surface text-ink-900">
                            <QrCode className="h-5 w-5" />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col justify-between rounded-xl border border-white/15 bg-ink-900/75 p-5 text-white backdrop-blur-xs sm:col-span-2">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ivory/70">
                            Hall Utilization
                          </p>
                          <p className="mt-2 font-display text-2xl font-semibold tabular-nums">
                            92.0%
                          </p>
                        </div>

                        <div className="my-4 space-y-2.5">
                          <div>
                            <div className="mb-1 flex items-center justify-between text-xs text-ivory/85">
                              <span>Keynote</span>
                              <span className="tabular-nums">1,240</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-white/10">
                              <div className="h-full w-4/5 rounded-full bg-cobalt-500" />
                            </div>
                          </div>
                          <div>
                            <div className="mb-1 flex items-center justify-between text-xs text-ivory/85">
                              <span>Workshops</span>
                              <span className="tabular-nums">600</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-white/10">
                              <div className="h-full w-3/5 rounded-full bg-coral-500" />
                            </div>
                          </div>
                        </div>

                        <p className="text-[11px] text-ivory/70">
                          4 Tracks · 3 Days
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </ImageReveal>
            </div>
          </div>
        </Container>
      </Section>

      {/* Final CTA Band */}
      <Section spacing="sm" className="border-t border-[var(--border-subtle)] bg-surface">
        <Container>
          <ScrollReveal direction="up" distance={20}>
            <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[var(--border-default)] bg-ivory-soft p-7 sm:p-10 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                  Organizer Workspace
                </p>
                <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
                  Ready to explore the NIPRIX Event Management organizer
                  experience?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Step inside the interactive workspace preview to inspect
                  events, filter attendee rosters, and review organization
                  settings.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Button variant="primary" size="lg" asChild>
                  <Link href="/dashboard">
                    Open Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link href="/dashboard/events">Browse Events</Link>
                </Button>
              </div>
            </div>
          </ScrollReveal>
        </Container>
      </Section>
    </>
  );
}
