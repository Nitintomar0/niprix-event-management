import { Card } from "@/components/ui/card";
import { MotionHoverCard } from "@/components/animations/MotionPrimitives";
import { cn } from "@/lib/utils";
import type { DashboardMetric } from "@/types/dashboard";

interface MetricCardProps {
  metric: DashboardMetric;
  className?: string;
}

export function MetricCard({ metric, className }: MetricCardProps) {
  return (
    <MotionHoverCard lift={-2} className="h-full">
      <Card
        className={cn(
          "flex h-full flex-col justify-between border-[var(--border-subtle)] bg-surface p-5 transition-colors hover:border-[var(--border-default)]",
          className
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            {metric.label}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              "h-2 w-2 rounded-full",
              metric.signal === "navy" && "bg-ink-900",
              metric.signal === "blue" && "bg-cobalt-600",
              metric.signal === "orange" && "bg-coral-500"
            )}
          />
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-3">
          <span className="font-display text-2xl font-semibold tracking-tight text-ink-900 tabular-nums sm:text-[1.75rem]">
            {metric.value}
          </span>
          {metric.delta && (
            <span
              className={cn(
                "text-xs font-medium",
                metric.signal === "orange"
                  ? "text-coral-600"
                  : "text-cobalt-700"
              )}
            >
              {metric.delta}
            </span>
          )}
        </div>

        {metric.helper && (
          <p className="mt-2.5 border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--text-secondary)]">
            {metric.helper}
          </p>
        )}
      </Card>
    </MotionHoverCard>
  );
}
