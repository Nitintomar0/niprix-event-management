"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BrandLogo } from "@/components/common/BrandLogo";
import type { OrganizationStatus } from "@/types/auth";

interface WorkspaceGuardStateProps {
  mode: "restricted" | "error";
  accountEmail: string;
  organizationName?: string;
  organizationStatus?: Exclude<OrganizationStatus, "active">;
}

export function WorkspaceGuardState({
  mode,
  accountEmail,
  organizationName,
  organizationStatus = "inactive",
}: WorkspaceGuardStateProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.refresh();
      router.push("/login");
    }
  };

  const handleRetry = () => {
    setRetrying(true);
    router.refresh();
    window.setTimeout(() => {
      setRetrying(false);
    }, 800);
  };

  const isRestricted = mode === "restricted";
  const statusLabel =
    organizationStatus === "suspended" ? "Suspended" : "Inactive";

  return (
    <div className="relative flex min-h-dvh flex-col bg-[#FAF8F4]">
      {/* Subtle architectural warm ivory & cobalt/coral ambiance */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 20% 15%, rgba(236, 206, 187, 0.3) 0%, transparent 45%), radial-gradient(circle at 82% 22%, rgba(207, 215, 242, 0.36) 0%, transparent 48%), linear-gradient(180deg, #FAF8F4 0%, #F5F2EB 100%)",
        }}
      />

      {/* Minimal Top Brand Header */}
      <header className="relative z-10 border-b border-[var(--border-subtle)] bg-[#10192A] px-5 py-4 text-white sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <Link
            href="/"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <BrandLogo tone="light" size="md" />
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ivory/80 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Homepage
          </Link>
        </div>
      </header>

      {/* Main Centered Guard Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-lg overflow-hidden rounded-[28px] border border-[#E5E0D7] bg-[#FDFCF9] shadow-[0_24px_60px_-15px_rgba(16,25,42,0.12)]">
          {/* Midnight Navy Accent Strip */}
          <div className="bg-[#10192A] px-6 py-5 text-white sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EDE7DF]">
                {isRestricted ? (
                  <>
                    <ShieldAlert className="h-3.5 w-3.5 text-[#E58C64]" />
                    Organization {statusLabel}
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-[#E58C64]" />
                    Verification Interrupted
                  </>
                )}
              </span>

              {organizationName && (
                <span className="truncate text-xs font-medium text-ivory/75">
                  {organizationName}
                </span>
              )}
            </div>

            <h1 className="mt-4 font-serif text-[28px] font-normal leading-tight text-white sm:text-[32px]">
              {isRestricted
                ? `Workspace access is ${organizationStatus}`
                : "Unable to load organization workspace"}
            </h1>
          </div>

          <div className="space-y-5 p-6 sm:p-8">
            {isRestricted ? (
              <div className="space-y-3 text-sm leading-relaxed text-[#465166]">
                <p>
                  {organizationStatus === "suspended"
                    ? "Your NIPRIX organization account has been suspended. Workspace dashboards, event management, participant records, and media uploads are currently blocked."
                    : "Your NIPRIX organization account is currently inactive. Workspace access, event publishing, and media uploads are disabled until your organization is reactivated."}
                </p>

                <div className="rounded-xl border border-[#EED4C8] bg-[#FAF0EC] p-4 text-xs leading-relaxed text-[#8C482C]">
                  <p className="font-display font-semibold text-[#7A3B20]">
                    Signed-in account: {accountEmail}
                  </p>
                  <p className="mt-1">
                    Current organization status:{" "}
                    <strong className="uppercase">{organizationStatus}</strong>.
                    Contact your NIPRIX platform administrator if you believe
                    this restriction should be lifted.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm leading-relaxed text-[#465166]">
                <p>
                  Your session is authenticated as{" "}
                  <strong className="font-semibold text-[#10192A]">
                    {accountEmail}
                  </strong>
                  , but a temporary database or network issue prevented us from
                  verifying your organization profile.
                </p>
                <p className="text-xs text-[#646E82]">
                  No workspace data has been exposed and no duplicate account
                  was created. Retry below once your connection is stable.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
              {!isRestricted && (
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={retrying || signingOut}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1F2D7A] via-[#3448A8] to-[#5865C7] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(31,45,122,0.45)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
                >
                  {retrying ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Retrying...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      Retry Workspace Check
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className={
                  isRestricted
                    ? "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1F2D7A] via-[#3448A8] to-[#5865C7] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(31,45,122,0.45)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
                    : "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#D4CEC3] bg-white px-5 text-sm font-medium text-[#172338] transition-colors hover:bg-[#F5F2EB] disabled:opacity-60 cursor-pointer"
                }
              >
                {signingOut ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing out...
                  </>
                ) : (
                  <>
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
