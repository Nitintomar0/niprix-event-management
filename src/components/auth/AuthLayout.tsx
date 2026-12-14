"use client";

import { useRef } from "react";
import {
  gsap,
  GSAP_DEFAULTS,
  registerGsapPlugins,
  useGSAP,
} from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import {
  AuthBrandPanel,
  type AuthPanelVariant,
} from "@/components/auth/AuthBrandPanel";
import { cn } from "@/lib/utils";

interface AuthLayoutProps {
  variant?: AuthPanelVariant;
  children: React.ReactNode;
}

export function AuthLayout({
  variant = "signup",
  children,
}: AuthLayoutProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();
      const card = cardRef.current;
      if (!card || reducedMotion) return;

      gsap.fromTo(
        card,
        { y: 16, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
        }
      );
    },
    { scope: cardRef, dependencies: [variant, reducedMotion] }
  );

  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-[#FAF5EE] lg:flex-row">
      {/* Left Deep Navy / Indigo Brand Panel (~41.5–42% on desktop) */}
      <AuthBrandPanel variant={variant} />

      {/* Right Warm Cream / Peach / Lavender Atmospheric Form Surface (~58%) */}
      <main className="relative flex flex-1 items-center justify-center overflow-x-clip px-4 py-6 sm:px-8 sm:py-9 lg:w-[58.5%] lg:px-10 lg:py-8 xl:w-[58%] xl:px-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 12% 18%, rgba(223, 181, 152, 0.42) 0%, transparent 48%), radial-gradient(circle at 92% 16%, rgba(196, 204, 238, 0.45) 0%, transparent 50%), radial-gradient(circle at 6% 82%, rgba(232, 189, 156, 0.42) 0%, transparent 45%), linear-gradient(180deg, #FBF8F3 0%, #F4EFE7 100%)",
          }}
        />

        <div
          ref={cardRef}
          className={cn(
            "relative z-10 w-full",
            variant === "login" ? "max-w-[520px]" : "max-w-[640px]"
          )}
        >
          <div className="rounded-[24px] border border-[#EAE4D9] bg-[#FCFBF8] p-5 shadow-[0_28px_72px_-18px_rgba(16,27,56,0.16)] sm:rounded-[30px] sm:p-8 lg:px-10 lg:py-8">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
