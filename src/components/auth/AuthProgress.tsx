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
    <nav aria-label="Onboarding progress" className="mx-auto w-full max-w-[380px]">
      <div className="relative grid grid-cols-3 items-start">
        {/* Background track aligned strictly between column 1 center and column 3 center */}
        <div
          aria-hidden="true"
          className="absolute left-[16.6667%] right-[16.6667%] top-[10px] h-[1.5px] rounded-full bg-[#DCD8CF]"
        />
        {/* Active deep royal-navy progress track */}
        <div
          aria-hidden="true"
          className="absolute left-[16.6667%] right-[16.6667%] top-[10px] h-[1.5px] overflow-hidden rounded-full"
        >
          <motion.div
            initial={false}
            animate={{ width: progressPercent }}
            transition={MOTION_TRANSITION.smooth}
            className="h-full rounded-full bg-[#223494]"
          />
        </div>

        {AUTH_STEPS.map((step) => {
          const isCompleted = step.id < currentStep;
          const isActive = step.id === currentStep;

          return (
            <div
              key={step.id}
              aria-current={isActive ? "step" : undefined}
              className="relative z-10 flex flex-col items-center gap-1.5 text-center"
            >
              <div
                className={cn(
                  "flex h-[20px] w-[20px] items-center justify-center rounded-full transition-colors duration-200",
                  isActive &&
                    "border-[5px] border-[#223494] bg-white shadow-[0_0_0_3px_rgba(34,52,148,0.12)]",
                  isCompleted && "bg-[#223494] text-white",
                  !isActive &&
                    !isCompleted &&
                    "border-[1.5px] border-[#CBC7BE] bg-white"
                )}
              >
                {isCompleted ? (
                  <Check className="h-3 w-3 stroke-[2.5]" />
                ) : !isActive ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#737A8A]" />
                ) : null}
              </div>

              <span
                className={cn(
                  "text-[11.5px] tracking-tight whitespace-nowrap",
                  isActive
                    ? "font-semibold text-[#10192A]"
                    : isCompleted
                      ? "font-medium text-[#223494]"
                      : "font-normal text-[#6B7282]"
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
