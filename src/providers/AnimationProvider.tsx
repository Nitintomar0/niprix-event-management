"use client";

import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { ScrollTrigger, registerGsapPlugins } from "@/lib/gsap";
import { SmoothScrollProvider } from "@/providers/SmoothScrollProvider";

interface AnimationProviderProps {
  children: React.ReactNode;
}

/**
 * Root animation coordinator combining Framer Motion user-motion preferences,
 * GSAP plugin registration, font-ready ScrollTrigger refresh, and Lenis scrolling.
 */
export function AnimationProvider({ children }: AnimationProviderProps) {
  useEffect(() => {
    registerGsapPlugins();

    let cancelled = false;

    if (typeof document !== "undefined" && "fonts" in document) {
      document.fonts.ready.then(() => {
        if (!cancelled) {
          ScrollTrigger.refresh();
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScrollProvider>{children}</SmoothScrollProvider>
    </MotionConfig>
  );
}
