"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

let pluginsRegistered = false;

/**
 * Registers GSAP core plugins exactly once on the client.
 */
export function registerGsapPlugins(): void {
  if (typeof window === "undefined" || pluginsRegistered) {
    return;
  }

  gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);
  pluginsRegistered = true;
}

export const GSAP_DEFAULTS = {
  ease: "power3.out",
  easeSmooth: "expo.out",
  duration: {
    fast: 0.45,
    base: 0.75,
    slow: 1.05,
  },
  stagger: {
    chars: 0.018,
    words: 0.045,
    lines: 0.09,
    cards: 0.09,
  },
  scrollStart: "top 86%",
} as const;

/**
 * Checks whether the user prefers reduced motion via media query.
 */
export function isReducedMotionPreferred(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export { gsap, ScrollTrigger, SplitText, useGSAP };
