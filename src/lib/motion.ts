import type { Transition, Variants } from "framer-motion";

export const MOTION_TRANSITION: Record<"snappy" | "smooth" | "spring", Transition> = {
  snappy: {
    duration: 0.22,
    ease: [0.22, 1, 0.36, 1],
  },
  smooth: {
    duration: 0.38,
    ease: [0.22, 1, 0.36, 1],
  },
  spring: {
    type: "spring",
    stiffness: 420,
    damping: 32,
    mass: 0.8,
  },
};

export const MOTION_VARIANTS: Record<
  "fadeUp" | "dialogOverlay" | "dialogPanel" | "dropdown",
  Variants
> = {
  fadeUp: {
    hidden: { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: MOTION_TRANSITION.smooth,
    },
  },
  dialogOverlay: {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { duration: 0.2 },
    },
    exit: {
      opacity: 0,
      transition: { duration: 0.18 },
    },
  },
  dialogPanel: {
    hidden: { opacity: 0, scale: 0.97, y: 8 },
    visible: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: MOTION_TRANSITION.smooth,
    },
    exit: {
      opacity: 0,
      scale: 0.98,
      y: 6,
      transition: { duration: 0.16, ease: "easeIn" },
    },
  },
  dropdown: {
    hidden: { opacity: 0, y: -6, scale: 0.98 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: MOTION_TRANSITION.snappy,
    },
    exit: {
      opacity: 0,
      y: -4,
      scale: 0.98,
      transition: { duration: 0.14 },
    },
  },
};
