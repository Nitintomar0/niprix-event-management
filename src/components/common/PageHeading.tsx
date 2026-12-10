import { SplitTextReveal } from "@/components/animations/SplitTextReveal";
import { cn } from "@/lib/utils";

interface PageHeadingProps {
  title: string;
  description?: string;
  eyebrow?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  animateTitle?: boolean;
  className?: string;
}

export function PageHeading({
  title,
  description,
  eyebrow,
  meta,
  actions,
  animateTitle = false,
  className,
}: PageHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 lg:flex-row lg:items-end lg:justify-between",
        className
      )}
    >
      <div className="space-y-1.5">
        {(eyebrow || meta) && (
          <div className="flex flex-wrap items-center gap-2.5">
            {eyebrow && (
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                {eyebrow}
              </span>
            )}
            {meta}
          </div>
        )}

        {animateTitle ? (
          <SplitTextReveal
            as="h1"
            variant="words"
            triggerOnMount
            duration={0.48}
            stagger={0.025}
            yOffset={75}
            className="font-display text-2xl font-semibold tracking-tight text-ink-900 sm:text-[1.75rem]"
          >
            {title}
          </SplitTextReveal>
        ) : (
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink-900 sm:text-[1.75rem]">
            {title}
          </h1>
        )}

        {description && (
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
