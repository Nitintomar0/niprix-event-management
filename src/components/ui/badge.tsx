import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        navy: "border-ink-900/15 bg-ink-900 text-white",
        blue: "border-cobalt-200 bg-cobalt-50 text-cobalt-700",
        orange: "border-coral-200 bg-coral-50 text-coral-600",
        outline:
          "border-[var(--border-default)] bg-surface text-[var(--text-secondary)]",
        muted:
          "border-[var(--border-subtle)] bg-surface-muted text-[var(--text-secondary)]",
      },
    },
    defaultVariants: {
      variant: "blue",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
