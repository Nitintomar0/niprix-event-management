import { cn } from "@/lib/utils";

interface GoldArcMotifsProps {
  variant?: "hero" | "card" | "features" | "metrics" | "cta";
  className?: string;
}

/**
 * Restrained hair-thin champagne gold bezier wave arcs echoing the architectural
 * curves across dark editorial bands. Decorative only (`aria-hidden`).
 */
export function GoldArcMotifs({
  variant = "hero",
  className,
}: GoldArcMotifsProps) {
  if (variant === "card") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 360 120"
        fill="none"
        className={cn("pointer-events-none select-none", className)}
        preserveAspectRatio="none"
      >
        <path
          d="M-20 98C70 42 185 112 380 28"
          stroke="url(#niprixGoldLineCard)"
          strokeWidth="1"
        />
        <path
          d="M-10 115C98 58 212 124 380 54"
          stroke="url(#niprixGoldLineCard)"
          strokeOpacity="0.45"
          strokeWidth="0.75"
        />
        <defs>
          <linearGradient id="niprixGoldLineCard" x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C99A45" stopOpacity="0" />
            <stop offset="45%" stopColor="#F1CB7A" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#C99A45" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 240"
      fill="none"
      className={cn("pointer-events-none select-none", className)}
      preserveAspectRatio="none"
    >
      <path
        d={
          variant === "cta"
            ? "M-40 210C220 85 440 195 720 145C1010 95 1230 195 1480 65"
            : variant === "metrics"
              ? "M-40 165C260 55 540 205 840 110C1110 25 1290 145 1480 48"
              : "M-40 185C280 70 590 230 920 118C1160 36 1320 145 1480 82"
        }
        stroke="url(#niprixGoldWavePrimary)"
        strokeWidth="1.25"
      />
      <path
        d={
          variant === "cta"
            ? "M-40 165C250 230 510 80 760 175C1030 245 1270 115 1480 185"
            : "M-40 218C320 120 620 242 960 152C1195 90 1350 182 1480 126"
        }
        stroke="url(#niprixGoldWaveSecondary)"
        strokeWidth="0.9"
      />
      <defs>
        <linearGradient id="niprixGoldWavePrimary" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C99A45" stopOpacity="0.06" />
          <stop offset="22%" stopColor="#F1CB7A" stopOpacity="0.48" />
          <stop offset="50%" stopColor="#C99A45" stopOpacity="0.16" />
          <stop offset="82%" stopColor="#F1CB7A" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#C99A45" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id="niprixGoldWaveSecondary" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D9AD5B" stopOpacity="0" />
          <stop offset="35%" stopColor="#D9AD5B" stopOpacity="0.28" />
          <stop offset="72%" stopColor="#F1CB7A" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#D9AD5B" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}
