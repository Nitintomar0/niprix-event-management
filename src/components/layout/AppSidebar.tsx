"use client";

import { useRef } from "react";
import { gsap, GSAP_DEFAULTS, registerGsapPlugins, useGSAP } from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { SidebarAmbientWaves } from "@/components/layout/sidebar/SidebarAmbientWaves";
import { SidebarBrand } from "@/components/layout/sidebar/SidebarBrand";
import { OrganizationSwitcher } from "@/components/layout/sidebar/OrganizationSwitcher";
import { WorkspaceNavigation } from "@/components/layout/sidebar/WorkspaceNavigation";
import { SidebarQuickActions } from "@/components/layout/sidebar/SidebarQuickActions";
import { SidebarUserProfile } from "@/components/layout/sidebar/SidebarUserProfile";
import { SidebarMobileDrawer } from "@/components/layout/sidebar/SidebarMobileDrawer";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function AppSidebar({
  collapsed = false,
  onToggleCollapse,
}: AppSidebarProps) {
  const glassRef = useRef<HTMLDivElement>(null);
  const pointerRafRef = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      registerGsapPlugins();
      const glass = glassRef.current;
      if (!glass || reducedMotion) return;

      gsap.fromTo(
        glass,
        { opacity: 0.4, x: -12 },
        {
          opacity: 1,
          x: 0,
          duration: 0.5,
          ease: GSAP_DEFAULTS.easeSmooth,
          clearProps: "transform,opacity",
        }
      );
    },
    { scope: glassRef, dependencies: [reducedMotion] }
  );

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || pointerRafRef.current !== null) return;
    const target = glassRef.current;
    if (!target) return;

    const clientX = event.clientX;
    const clientY = event.clientY;
    pointerRafRef.current = window.requestAnimationFrame(() => {
      pointerRafRef.current = null;
      const rect = target.getBoundingClientRect();
      const relX = Math.round(clientX - rect.left);
      const relY = Math.round(clientY - rect.top);
      target.style.setProperty("--glass-pointer-x", `${relX}px`);
      target.style.setProperty("--glass-pointer-y", `${relY}px`);
      target.style.setProperty("--glass-pointer-opacity", "1");
    });
  };

  const handlePointerLeave = () => {
    if (pointerRafRef.current !== null) {
      window.cancelAnimationFrame(pointerRafRef.current);
      pointerRafRef.current = null;
    }
    glassRef.current?.style.setProperty("--glass-pointer-opacity", "0");
  };

  return (
    <aside
      aria-label="Primary sidebar"
      className={cn(
        "relative z-40 hidden shrink-0 p-3 lg:block",
        !reducedMotion &&
          "transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        collapsed ? "lg:w-[110px]" : "lg:w-[292px] xl:w-[328px]"
      )}
    >
      <div className="sticky top-3 h-[calc(100dvh-24px)]">
        <div
          ref={glassRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="niprix-liquid-sidebar relative flex h-full w-full flex-col justify-between rounded-[24px]"
        >
          <SidebarAmbientWaves />

          <div className="relative z-20 flex min-h-0 flex-1 flex-col">
            <SidebarBrand
              collapsed={collapsed}
              onToggleCollapse={onToggleCollapse}
              showWindowDots
            />

            <OrganizationSwitcher collapsed={collapsed} />

            {/* Middle workspace links & quick actions scroll independently if viewport height is tight */}
            <div
              data-lenis-prevent
              className={cn(
                "min-h-0 flex-1 pb-4",
                collapsed
                  ? "overflow-visible"
                  : "overflow-y-auto overflow-x-hidden"
              )}
            >
              <WorkspaceNavigation
                collapsed={collapsed}
                layoutGroupId="niprix-desktop-nav"
              />

              <SidebarQuickActions collapsed={collapsed} />
            </div>
          </div>

          <SidebarUserProfile collapsed={collapsed} />
        </div>
      </div>
    </aside>
  );
}

export { SidebarMobileDrawer as MobileSidebarDrawer };
