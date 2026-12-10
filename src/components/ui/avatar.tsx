import { cn } from "@/lib/utils";

interface AvatarProps {
  initials: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  tone?: "navy" | "blue" | "surface";
  className?: string;
}

export function Avatar({
  initials,
  label,
  size = "md",
  tone = "navy",
  className,
}: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={label ?? initials}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg font-display font-semibold tracking-tight select-none",
        size === "sm" && "h-7 w-7 text-[11px]",
        size === "md" && "h-8 w-8 text-xs",
        size === "lg" && "h-12 w-12 rounded-xl text-sm",
        tone === "navy" && "bg-navy-900 text-white",
        tone === "blue" && "bg-blue-50 text-blue-700 border border-blue-200",
        tone === "surface" &&
          "bg-surface-muted text-navy-900 border border-[var(--border-default)]",
        className
      )}
    >
      {initials}
    </span>
  );
}
