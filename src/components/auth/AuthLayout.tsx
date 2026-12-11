"use client";

import { motion } from "framer-motion";
import {
  AuthBrandPanel,
  type AuthPanelVariant,
} from "@/components/auth/AuthBrandPanel";
import { MOTION_TRANSITION } from "@/lib/motion";

interface AuthLayoutProps {
  variant?: AuthPanelVariant;
  children: React.ReactNode;
}

export function AuthLayout({
  variant = "signup",
  children,
}: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-[#FAF8F4] lg:flex-row">
      {/* Left Brand & Showcase Panel (~42% on desktop) */}
      <AuthBrandPanel variant={variant} />

      {/* Right Warm Ivory Form Canvas (~58% on desktop) */}
      <main className="relative flex flex-1 items-center justify-center overflow-x-clip px-4 py-6 sm:px-8 sm:py-10 lg:w-[58%] lg:px-10 lg:py-8 xl:px-14">
        {/* Soft warm ivory + subtle peach & periwinkle ambient gradients matching reference */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 22% 14%, rgba(236, 206, 187, 0.34) 0%, transparent 45%), radial-gradient(circle at 86% 24%, rgba(207, 215, 242, 0.42) 0%, transparent 48%), radial-gradient(circle at 12% 85%, rgba(238, 212, 200, 0.28) 0%, transparent 42%), linear-gradient(180deg, #FAF8F4 0%, #F5F2EB 100%)",
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={MOTION_TRANSITION.smooth}
          className="relative z-10 w-full max-w-[630px]"
        >
          <div className="rounded-[24px] border border-[#E5E0D7]/90 bg-[#FDFCF9] p-5 shadow-[0_24px_60px_-15px_rgba(16,25,42,0.12)] sm:rounded-[32px] sm:p-8 lg:px-10 lg:py-8">
            {children}
          </div>
        </motion.div>
      </main>
    </div>
  );
}
