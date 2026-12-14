"use client";

import { motion } from "framer-motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * Shared animated liquid-glass active surface indicator.
 * Moves smoothly across navigation links with restrained champagne refraction,
 * glowing top highlight, and a signature illuminated gold right rim.
 */
export function LiquidActiveIndicator({
  layoutId,
}: {
  layoutId: string;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.span
      layoutId={layoutId}
      transition={
        reducedMotion
          ? { duration: 0.01 }
          : {
              type: "spring",
              stiffness: 380,
              damping: 31,
              mass: 0.8,
            }
      }
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl border border-[rgba(245,204,131,0.4)]"
      style={{
        background:
          "linear-gradient(96deg, rgba(210, 164, 76, 0.28) 0%, rgba(231, 189, 112, 0.16) 58%, rgba(248, 216, 151, 0.34) 100%)",
        boxShadow:
          "0 10px 28px -8px rgba(213, 166, 78, 0.36), inset 0 1px 0 rgba(255, 245, 224, 0.32), inset 0 -1px 0 rgba(213, 166, 78, 0.2)",
      }}
    >
      {/* Internal warm specular liquid crest */}
      <span
        className="absolute inset-x-3 top-0 h-[1px]"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(255, 245, 220, 0.65) 50%, transparent 100%)",
        }}
      />

      {/* Right-edge glowing champagne flare matching reference */}
      <span
        className="absolute inset-y-1.5 right-0 w-[3px] rounded-l-full"
        style={{
          background:
            "linear-gradient(180deg, #F8D897 0%, #D5A64E 55%, #F8D897 100%)",
          boxShadow: "0 0 12px 1px rgba(248, 216, 151, 0.72)",
        }}
      />

      {/* Restrained liquid light reflection sweep when settling */}
      {!reducedMotion && (
        <motion.span
          initial={{ x: "-100%", opacity: 0.45 }}
          animate={{ x: "180%", opacity: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-y-0 w-1/2 -skew-x-12"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, rgba(255, 245, 220, 0.32) 50%, transparent 100%)",
          }}
        />
      )}
    </motion.span>
  );
}
