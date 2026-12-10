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
import type { ScrollRevealProps } from "@/types/animation";

/**
 * Scroll-triggered entrance animation for sections and standalone blocks.
 * Do not pair directly with Framer Motion transforms on the same element.
 */
export function ScrollReveal({
  children,
  className,
  direction = "up",
  distance = 28,
  delay = 0,
  duration = GSAP_DEFAULTS.duration.base,
  scale = 1,
  start = GSAP_DEFAULTS.scrollStart,
  once = true,
}: ScrollRevealProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();

      const el = elementRef.current;
      if (!el || reducedMotion) {
        return;
      }

      const fromVars: gsap.TweenVars = {
        opacity: 0,
        duration,
        delay,
        ease: GSAP_DEFAULTS.ease,
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: el,
          start,
          once,
        },
      };

      if (direction === "up") fromVars.y = distance;
      if (direction === "down") fromVars.y = -distance;
      if (direction === "left") fromVars.x = distance;
      if (direction === "right") fromVars.x = -distance;
      if (scale !== 1) fromVars.scale = scale;

      gsap.from(el, fromVars);
    },
    {
      scope: elementRef,
      dependencies: [
        direction,
        distance,
        delay,
        duration,
        scale,
        start,
        once,
        reducedMotion,
      ],
    }
  );

  return (
    <div ref={elementRef} className={cn(className)}>
      {children}
    </div>
  );
}
