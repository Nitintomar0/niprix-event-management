"use client";

import { createContext, useContext } from "react";
import type { DashboardAuthContext } from "@/types/auth";

const DashboardAuthReactContext = createContext<DashboardAuthContext | null>(
  null
);

export function DashboardAuthProvider({
  value,
  children,
}: {
  value: DashboardAuthContext;
  children: React.ReactNode;
}) {
  return (
    <DashboardAuthReactContext.Provider value={value}>
      {children}
    </DashboardAuthReactContext.Provider>
  );
}

export function useDashboardAuth(): DashboardAuthContext | null {
  return useContext(DashboardAuthReactContext);
}
