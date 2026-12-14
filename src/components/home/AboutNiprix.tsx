"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useSmoothScroll } from "@/providers/SmoothScrollProvider";
import { ImageReveal } from "@/components/animations/ImageReveal";
import { GoldArcMotifs } from "@/components/home/GoldArcMotifs";

export function AboutNiprix() {
  const sectionRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  const { scrollTo } = useSmoothScroll();

  useGSAP(
    () => {
      registerGsapPlugins();
      const root = sectionRef.current;
      if (!root || reducedMotion) return;

      gsap.fromTo(
        "[data-about-reveal]",
        { y: 22, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.72,
          stagger: 0.1,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: root,
            start: "top 80%",
            once: true,
          },
        }
      );

      gsap.fromTo(
        "[data-about-card]",
        { y: 28, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          delay: 0.15,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: "[data-about-card]",
            start: "top 88%",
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
      id="about"
      className="relative overflow-hidden bg-[#F3F0E7] py-16 text-[#17253B] sm:py-22 lg:py-26"
    >
      {/* Subtle warm editorial corner border lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[rgba(184,138,59,0.22)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[rgba(184,138,59,0.22)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1260px] px-5 sm:px-7 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Editorial Copy */}
          <div className="lg:col-span-5">
            <div
              data-about-reveal=""
              className="mb-4 flex items-center gap-3"
            >
              <span aria-hidden="true" className="h-px w-8 bg-[#B88A3B]" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#B88A3B]">
                About NIPRIX
              </span>
            </div>

            <h2
              data-about-reveal=""
              className="font-editorial text-[2.45rem] leading-[1.04] tracking-[-0.02em] text-[#17253B] sm:text-[3.1rem] lg:text-[3.35rem]"
            >
              Beyond events,
              <span className="mt-0.5 block pr-2 italic text-[#B88A3B]">
                a bigger picture.
              </span>
            </h2>

            <p
              data-about-reveal=""
              className="mt-5 max-w-md text-[15.5px] leading-[1.72] text-[#60646C]"
            >
              NIPRIX brings branded event pages, structured registrations,
              ticket categories, and attendee operations together in one calm
              workspace — helping organizations deliver remarkably organized
              experiences at any scale.
            </p>

            <div data-about-reveal="" className="mt-7">
              <a
                href="#features"
                onClick={(event) => {
                  event.preventDefault();
                  scrollTo("#features", { offset: -74 });
                }}
                className="home-gold-cta inline-flex min-h-11 items-center gap-2 rounded-full px-6 text-[13.5px] font-semibold"
              >
                <span>Discover Our Platform</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Right: Editorial Team Photography + Overlapping Obsidian Perspective Card */}
          <div className="lg:col-span-7">
            <div className="relative lg:pr-14">
              <ImageReveal
                variant="iris-inset"
                duration={0.95}
                className="rounded-2xl border border-[rgba(184,138,59,0.28)] bg-[#FAF8F2] shadow-[0_24px_56px_-22px_rgba(23,37,59,0.22)]"
              >
                <div
                  data-image-reveal-media=""
                  className="relative aspect-[16/10] w-full"
                >
                  <Image
                    src="/images/about-event-team.jpg"
                    alt="NIPRIX event leadership team collaborating in a glass studio boardroom at dusk"
                    fill
                    sizes="(max-width: 1024px) 100vw, 52vw"
                    className="object-cover object-left"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#17253B]/18 via-transparent to-transparent"
                  />
                </div>
              </ImageReveal>

              {/* Overlapping Dark Perspective Card */}
              <div
                data-about-card=""
                className="relative mt-5 overflow-hidden rounded-2xl border border-[rgba(216,177,105,0.3)] bg-[#11110F] p-6 text-[#F7F4ED] shadow-[0_26px_64px_-18px_rgba(8,8,7,0.58)] sm:p-7 lg:absolute lg:right-0 lg:top-1/2 lg:mt-0 lg:w-[270px] lg:-translate-y-1/2 xl:w-[295px]"
              >
                <div className="relative z-10">
                  <div className="mb-3 flex items-center gap-2.5">
                    <span aria-hidden="true" className="h-px w-5 bg-[#C99A45]" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D9AD5B]">
                      Our Perspective
                    </span>
                  </div>

                  <h3 className="font-editorial text-[1.65rem] leading-[1.12] tracking-[-0.015em] text-[#F7F4ED]">
                    Clarity is more than a number.
                  </h3>

                  <p className="mt-3 text-[13px] leading-[1.65] text-[#C9C4B9]">
                    It&apos;s understanding the real context behind every
                    session, registration tier, and attendee interaction.
                  </p>

                  <Link
                    href="/signup"
                    className="group mt-4 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#D9AD5B] transition-colors hover:text-[#F1CB7A]"
                  >
                    <span>Start with NIPRIX</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </div>

                <GoldArcMotifs
                  variant="card"
                  className="pointer-events-none absolute bottom-0 left-0 h-16 w-full opacity-75"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
