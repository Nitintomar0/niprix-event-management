import Image from "next/image";
import { cn } from "@/lib/utils";
import { BRAND } from "@/constants/brand";

interface BrandLogoProps {
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BrandLogo({
  tone = "dark",
  size = "md",
  className,
}: BrandLogoProps) {
  const badgeDimensions =
    size === "lg"
      ? "h-10 w-10 rounded-xl p-1.5"
      : size === "sm"
        ? "h-7 w-7 rounded-lg p-1"
        : "h-8 w-8 rounded-lg p-1";

  const imageSize = size === "lg" ? 28 : size === "sm" ? 20 : 24;

  return (
    <span
      aria-label={BRAND.name}
      className={cn("inline-flex items-center gap-2.5", className)}
    >
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center border",
          badgeDimensions,
          tone === "dark"
            ? "border-[var(--border-default)] bg-white shadow-[var(--shadow-xs)]"
            : "border-white/25 bg-white/95 shadow-[0_6px_18px_-6px_rgba(0,0,0,0.45)]"
        )}
      >
        <Image
          src="/brand/niprix-logo.png"
          alt="NIPRIX logo"
          width={imageSize}
          height={imageSize}
          className="h-full w-full object-contain"
          priority
        />
      </span>
      <span className="flex flex-col gap-0.5 leading-tight">
        <span
          className={cn(
            "font-display font-semibold leading-none tracking-tight",
            size === "lg" ? "text-[19px]" : "text-[17px]",
            tone === "dark" ? "text-ink-900" : "text-white"
          )}
        >
          {BRAND.shortName}
        </span>
        <span
          className={cn(
            "font-medium leading-none uppercase tracking-[0.14em]",
            size === "lg" ? "text-[10px]" : "text-[9.5px]",
            tone === "dark" ? "text-[var(--text-muted)]" : "text-ivory/75"
          )}
        >
          EVENT MANAGEMENT
        </span>
      </span>
    </span>
  );
}
