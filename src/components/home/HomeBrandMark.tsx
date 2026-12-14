import Image from "next/image";
import { BRAND } from "@/constants/brand";
import { cn } from "@/lib/utils";

interface HomeBrandMarkProps {
  compact?: boolean;
  className?: string;
}

/**
 * Editorial luxury presentation of the official NIPRIX logo and wordmark.
 * Preserves the exact original `public/brand/niprix-logo.png` asset cleanly.
 */
export function HomeBrandMark({
  compact = false,
  className,
}: HomeBrandMarkProps) {
  return (
    <span
      aria-label={BRAND.name}
      className={cn("inline-flex items-center gap-3", className)}
    >
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-lg border border-[rgba(216,177,105,0.3)] bg-[#141310] shadow-[0_8px_20px_-8px_rgba(0,0,0,0.75)]",
          compact ? "h-8 w-8 p-1" : "h-9 w-9 p-1.5"
        )}
      >
        <Image
          src="/brand/niprix-logo.png"
          alt="NIPRIX logo"
          width={compact ? 22 : 24}
          height={compact ? 22 : 24}
          className="h-full w-full object-contain"
          priority
        />
      </span>
      <span className="flex flex-col gap-0.5 leading-none">
        <span
          className={cn(
            "font-semibold tracking-[0.06em] text-[#F7F4ED]",
            compact ? "text-[15px]" : "text-[17px]"
          )}
        >
          {BRAND.shortName}
        </span>
        <span
          className={cn(
            "font-medium uppercase tracking-[0.18em] text-[#C99A45]",
            compact ? "text-[8.5px]" : "text-[9px]"
          )}
        >
          EVENT MANAGEMENT
        </span>
      </span>
    </span>
  );
}
