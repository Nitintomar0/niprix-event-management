import type { ElementType } from "react";

export type SplitVariant = "chars" | "words" | "lines";

export type RevealDirection = "up" | "down" | "left" | "right" | "none";

export type ImageRevealVariant = "curtain-up" | "curtain-left" | "iris-inset";

export interface SplitTextRevealProps {
  children: string;
  as?: Extract<ElementType, "h1" | "h2" | "h3" | "h4" | "p" | "span" | "div">;
  variant?: SplitVariant;
  className?: string;
  delay?: number;
  duration?: number;
  stagger?: number;
  yOffset?: number;
  triggerOnMount?: boolean;
  start?: string;
  once?: boolean;
}

export interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  direction?: RevealDirection;
  distance?: number;
  delay?: number;
  duration?: number;
  scale?: number;
  start?: string;
  once?: boolean;
}

export interface StaggerGroupProps {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
  duration?: number;
  yOffset?: number;
  start?: string;
  once?: boolean;
}

export interface ImageRevealProps {
  children: React.ReactNode;
  className?: string;
  variant?: ImageRevealVariant;
  duration?: number;
  delay?: number;
  scaleFrom?: number;
  start?: string;
  once?: boolean;
}
