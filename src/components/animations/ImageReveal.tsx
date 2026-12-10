"use client";

import { useRef } from "react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";
import type { ImageRevealProps, ImageRevealVariant } from "@/types/animation";

const CLIP_FROM: Record<ImageRevealVariant, string> = {
  "curtain-up": "inset(100% 0% 0% 0% round 16px)",
  "curtain-left": "inset(0% 100% 0% 0% round 16px)",
  "iris-inset": "inset(10% 8% 10% 8% round 24px)",
};

const CLIP_TO = "inset(0% 0% 0% 0% round 16px)";

/**
 * GSAP clip-path mask reveal paired with subtle inner media scaling on scroll.
 * Place `[data-image-reveal-media]` on the inner visual container to enable subtle scale-down.
 */
export function ImageReveal({
  children,
  className,
  variant = "curtain-up",
  duration = GSAP_DEFAULTS.duration.slow,
  delay = 0,
  scaleFrom = 1.07,
  start = GSAP_DEFAULTS.scrollStart,
  once = true,
}: ImageRevealProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();

      const wrapper = wrapperRef.current;
      if (!wrapper || reducedMotion) {
        return;
      }

      const media = wrapper.querySelector<HTMLElement>("[data-image-reveal-media]");

      const tl = gsap.timeline({
        delay,
        scrollTrigger: {
          trigger: wrapper,
          start,
          once,
        },
      });

      tl.fromTo(
        wrapper,
        {
          clipPath: CLIP_FROM[variant],
          opacity: 0.35,
        },
        {
          clipPath: CLIP_TO,
          opacity: 1,
          duration,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "clipPath,opacity",
        }
      );

      if (media) {
        tl.fromTo(
          media,
          { scale: scaleFrom },
          {
            scale: 1,
            duration: duration * 1.12,
            ease: GSAP_DEFAULTS.easeSmooth,
            clearProps: "transform",
          },
          0
        );
      }
    },
    {
      scope: wrapperRef,
      dependencies: [variant, duration, delay, scaleFrom, start, once, reducedMotion],
    }
  );

  return (
    <div ref={wrapperRef} className={cn("overflow-hidden", className)}>
      {children}
    </div>
  );
}
