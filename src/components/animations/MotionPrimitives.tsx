"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { MOTION_TRANSITION, MOTION_VARIANTS } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface MotionFadeInProps extends HTMLMotionProps<"div"> {
  delay?: number;
}

/**
 * Framer Motion component entrance animation for UI panels and cards.
 */
export function MotionFadeIn({
  children,
  className,
  delay = 0,
  ...props
}: MotionFadeInProps) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={MOTION_VARIANTS.fadeUp}
      transition={{ ...MOTION_TRANSITION.smooth, delay }}
      className={cn(className)}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface MotionHoverCardProps extends HTMLMotionProps<"div"> {
  lift?: number;
}

/**
 * Tactile hover interaction card. Keep separated from GSAP-transformed nodes
 * by placing GSAP stagger wrappers on the outer parent element.
 */
export function MotionHoverCard({
  children,
  className,
  lift = -3,
  ...props
}: MotionHoverCardProps) {
  return (
    <motion.div
      whileHover={{ y: lift }}
      transition={MOTION_TRANSITION.snappy}
      className={cn(className)}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface MotionPressableProps extends HTMLMotionProps<"div"> {
  scale?: number;
}

/**
 * Subtle tactile press interaction for buttons and interactive triggers.
 */
export function MotionPressable({
  children,
  className,
  scale = 0.98,
  ...props
}: MotionPressableProps) {
  return (
    <motion.div
      whileHover={{ y: -1 }}
      whileTap={{ scale }}
      transition={MOTION_TRANSITION.spring}
      className={cn("inline-flex", className)}
      {...props}
    >
      {children}
    </motion.div>
  );
}
