"use client";

import { Check } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { MOTION_TRANSITION } from "@/lib/motion";

const AUTH_STEPS = [
  { id: 1, label: "Organization" },
  { id: 2, label: "Account" },
  { id: 3, label: "Get Started" },
] as const;

interface AuthProgressProps {
  currentStep: 1 | 2 | 3;
}

export function AuthProgress({ currentStep }: AuthProgressProps) {
  const progressPercent =
    currentStep === 1 ? "0%" : currentStep === 2 ? "50%" : "100%";

  return (
    <nav aria-label="Onboarding progress" className="mx-auto w-full max-w-[360px]">
      <div className="relative flex items-start justify-between">
        {/* Background track */}
        <div
          aria-hidden="true"
          className="absolute left-[18px] right-[18px] top-[11px] h-[2px] rounded-full bg-[#E3DFD7]"
        />
        {/* Active cobalt progress track */}
        <div
          aria-hidden="true"
          className="absolute left-[18px] right-[18px] top-[11px] h-[2px] overflow-hidden rounded-full"
        >
          <motion.div
            initial={false}
            animate={{ width: progressPercent }}
            transition={MOTION_TRANSITION.smooth}
            className="h-full rounded-full bg-[#3649AC]"
          />
        </div>

        {AUTH_STEPS.map((step) => {
          const isCompleted = step.id < currentStep;
          const isActive = step.id === currentStep;

          return (
            <div
              key={step.id}
              aria-current={isActive ? "step" : undefined}
              className="relative z-10 flex flex-col items-center gap-1.5"
            >
              <div
                className={cn(
                  "flex h-[22px] w-[22px] items-center justify-center rounded-full transition-colors duration-200",
                  isActive &&
                    "bg-[#2B3E9E]/15 ring-2 ring-[#2B3E9E]/25",
                  isCompleted && "bg-[#2B3E9E] text-white",
                  !isActive &&
                    !isCompleted &&
                    "border border-[#C9C4BA] bg-white"
                )}
              >
                {isCompleted ? (
                  <Check className="h-3 w-3 stroke-[2.5]" />
                ) : (
                  <span
                    className={cn(
                      "rounded-full",
                      isActive
                        ? "h-2.5 w-2.5 bg-[#2B3E9E] ring-4 ring-[#2B3E9E]"
                        : "h-1.5 w-1.5 bg-[#9AA2B1]"
                    )}
                  />
                )}
              </div>

              <span
                className={cn(
                  "text-[11.5px] tracking-tight whitespace-nowrap",
                  isActive
                    ? "font-semibold text-[#10192A]"
                    : isCompleted
                      ? "font-medium text-[#2B3E9E]"
                      : "font-normal text-[#6A7487]"
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
