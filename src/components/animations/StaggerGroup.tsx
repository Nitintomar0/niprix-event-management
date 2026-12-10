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
import type { StaggerGroupProps } from "@/types/animation";

/**
 * Animates descendant `[data-stagger-item]` nodes sequentially on scroll.
 */
export function StaggerGroup({
  children,
  className,
  stagger = GSAP_DEFAULTS.stagger.cards,
  delay = 0,
  duration = GSAP_DEFAULTS.duration.base,
  yOffset = 26,
  start = GSAP_DEFAULTS.scrollStart,
  once = true,
}: StaggerGroupProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();

      const container = groupRef.current;
      if (!container || reducedMotion) {
        return;
      }

      const items = container.querySelectorAll<HTMLElement>("[data-stagger-item]");
      if (!items.length) {
        return;
      }

      gsap.from(items, {
        y: yOffset,
        opacity: 0,
        duration,
        delay,
        stagger,
        ease: GSAP_DEFAULTS.ease,
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: container,
          start,
          once,
        },
      });
    },
    {
      scope: groupRef,
      dependencies: [stagger, delay, duration, yOffset, start, once, reducedMotion],
    }
  );

  return (
    <div ref={groupRef} className={cn(className)}>
      {children}
    </div>
  );
}
