"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { MOTION_TRANSITION } from "@/lib/motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useSmoothScroll } from "@/providers/SmoothScrollProvider";
import { SidebarAmbientWaves } from "@/components/layout/sidebar/SidebarAmbientWaves";
import { SidebarBrand } from "@/components/layout/sidebar/SidebarBrand";
import { OrganizationSwitcher } from "@/components/layout/sidebar/OrganizationSwitcher";
import { WorkspaceNavigation } from "@/components/layout/sidebar/WorkspaceNavigation";
import { SidebarQuickActions } from "@/components/layout/sidebar/SidebarQuickActions";
import { SidebarUserProfile } from "@/components/layout/sidebar/SidebarUserProfile";

interface SidebarMobileDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function SidebarMobileDrawer({
  open,
  onClose,
}: SidebarMobileDrawerProps) {
  const { stop, start } = useSmoothScroll();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (open) {
      stop();
    } else {
      start();
    }
    return () => {
      start();
    };
  }, [open, stop, start]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reducedMotion ? { duration: 0.01 } : { duration: 0.22 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-[#0C0B0A]/55 backdrop-blur-sm"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile workspace navigation drawer"
            initial={reducedMotion ? { opacity: 0 } : { x: "-100%", opacity: 0.8 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { x: "-100%", opacity: 0.8 }}
            transition={
              reducedMotion
                ? { duration: 0.01 }
                : MOTION_TRANSITION.smooth
            }
            data-lenis-prevent
            className="fixed inset-y-2.5 left-2.5 z-50 flex w-[312px] max-w-[calc(100vw-20px)] flex-col overflow-hidden rounded-[24px]"
          >
            <div className="niprix-liquid-sidebar relative flex h-full flex-col justify-between rounded-[24px]">
              <SidebarAmbientWaves />

              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation menu"
                className="niprix-glass-surface absolute right-3.5 top-3.5 z-40 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#BEB9B0] hover:text-[#F8D897] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7BD70]/65"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative z-10 flex min-h-0 flex-1 flex-col">
                <SidebarBrand
                  collapsed={false}
                  onNavigate={onClose}
                  showWindowDots
                />

                <OrganizationSwitcher collapsed={false} onNavigate={onClose} />

                <div
                  data-lenis-prevent
                  className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-4"
                >
                  <WorkspaceNavigation
                    collapsed={false}
                    layoutGroupId="niprix-mobile-nav"
                    onNavigate={onClose}
                  />

                  <SidebarQuickActions collapsed={false} onNavigate={onClose} />
                </div>
              </div>

              <SidebarUserProfile collapsed={false} onNavigate={onClose} />
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
