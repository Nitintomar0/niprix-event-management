import { cn } from "@/lib/utils";
import { BRAND } from "@/constants/brand";

interface BrandLogoProps {
  tone?: "dark" | "light";
  className?: string;
}

export function BrandLogo({ tone = "dark", className }: BrandLogoProps) {
  return (
    <span
      aria-label={BRAND.name}
      className={cn("inline-flex items-center gap-2.5", className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
          tone === "dark"
            ? "border-ink-900/15 bg-ink-900 text-white shadow-[var(--shadow-xs)]"
            : "border-white/15 bg-white/10 text-white"
        )}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
        >
          <rect
            x="3.5"
            y="4.5"
            width="17"
            height="15"
            rx="3.5"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M3.5 9.5H20.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M8.5 14H13.5"
            stroke="#98A7EA"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="17" cy="14" r="1.7" fill="#C77B59" />
        </svg>
      </span>
      <span className="flex flex-col gap-0.5 leading-tight">
        <span
          className={cn(
            "font-display text-[17px] font-semibold leading-none tracking-tight",
            tone === "dark" ? "text-ink-900" : "text-white"
          )}
        >
          {BRAND.shortName}
        </span>
        <span
          className={cn(
            "text-[10px] font-medium leading-none uppercase tracking-[0.12em]",
            tone === "dark" ? "text-[var(--text-muted)]" : "text-ivory/65"
          )}
        >
          Event Management
        </span>
      </span>
    </span>
  );
}
