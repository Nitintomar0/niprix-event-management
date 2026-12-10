"use client";

import { useRef } from "react";
import {
  gsap,
  GSAP_DEFAULTS,
  SplitText,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";
import type { SplitTextRevealProps } from "@/types/animation";

/**
 * GSAP SplitText-powered typography reveal supporting character, word,
 * and line-by-line masked animations with automatic reduced-motion fallback.
 */
export function SplitTextReveal({
  children,
  as: Component = "h2",
  variant = "lines",
  className,
  delay = 0,
  duration,
  stagger,
  yOffset = 105,
  triggerOnMount = false,
  start = GSAP_DEFAULTS.scrollStart,
  once = true,
}: SplitTextRevealProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLElement | null>(null);
  const hasPlayedRef = useRef(false);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();

      const target = textRef.current;
      if (!target || reducedMotion) {
        return;
      }

      const splitType =
        variant === "chars"
          ? "chars,words"
          : variant === "words"
            ? "words,lines"
            : "lines";

      const resolvedDuration =
        duration ??
        (variant === "chars"
          ? GSAP_DEFAULTS.duration.fast
          : GSAP_DEFAULTS.duration.base);

      const resolvedStagger =
        stagger ??
        (variant === "chars"
          ? GSAP_DEFAULTS.stagger.chars
          : variant === "words"
            ? GSAP_DEFAULTS.stagger.words
            : GSAP_DEFAULTS.stagger.lines);

      const split = SplitText.create(target, {
        type: splitType,
        mask: variant,
        autoSplit: true,
        onSplit(self) {
          if (hasPlayedRef.current && once) {
            return;
          }

          const units =
            variant === "chars"
              ? self.chars
              : variant === "words"
                ? self.words
                : self.lines;

          if (!units.length) {
            return;
          }

          return gsap.from(units, {
            yPercent: yOffset,
            opacity: 0,
            duration: resolvedDuration,
            stagger: resolvedStagger,
            delay,
            ease: GSAP_DEFAULTS.easeSmooth,
            clearProps: "transform,opacity",
            onComplete: () => {
              hasPlayedRef.current = true;
            },
            ...(triggerOnMount
              ? {}
              : {
                  scrollTrigger: {
                    trigger: target,
                    start,
                    once,
                  },
                }),
          });
        },
      });

      return () => {
        split.revert();
      };
    },
    {
      scope: containerRef,
      dependencies: [
        children,
        variant,
        delay,
        duration,
        stagger,
        yOffset,
        triggerOnMount,
        start,
        once,
        reducedMotion,
      ],
    }
  );

  return (
    <div ref={containerRef} className="overflow-visible">
      <Component
        ref={(node: HTMLElement | null) => {
          textRef.current = node;
        }}
        className={cn(className)}
      >
        {children}
      </Component>
    </div>
  );
}
