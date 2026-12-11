"use client";

import { AlertCircle, CheckCircle2, Info, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { MOTION_TRANSITION } from "@/lib/motion";

export type FeedbackTone = "error" | "success" | "info";

interface AuthFeedbackProps {
  tone: FeedbackTone;
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  action?: React.ReactNode;
  className?: string;
}

export function AuthFeedback({
  tone,
  title,
  message,
  onRetry,
  retryLabel = "Try again",
  action,
  className,
}: AuthFeedbackProps) {
  const Icon =
    tone === "error"
      ? AlertCircle
      : tone === "success"
        ? CheckCircle2
        : Info;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={`${tone}-${title}-${message}`}
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={MOTION_TRANSITION.snappy}
        role={tone === "error" ? "alert" : "status"}
        aria-live={tone === "error" ? "assertive" : "polite"}
        className={cn(
          "rounded-xl border px-4 py-3 text-left",
          tone === "error" &&
            "border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error-text)]",
          tone === "success" &&
            "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]",
          tone === "info" &&
            "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info-text)]",
          className
        )}
      >
        <div className="flex items-start gap-2.5">
          <Icon className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-display text-xs font-semibold leading-snug">
              {title}
            </p>
            <p className="text-xs leading-relaxed opacity-90">{message}</p>
            {(onRetry || action) && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 hover:opacity-80 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {retryLabel}
                  </button>
                )}
                {action}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
