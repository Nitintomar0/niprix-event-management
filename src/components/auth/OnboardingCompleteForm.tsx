"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  LogOut,
  RefreshCw,
} from "lucide-react";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import {
  uploadOrganizationLogo,
  validateOrganizationLogoFile,
} from "@/lib/supabase/storage";
import { MOTION_TRANSITION } from "@/lib/motion";
import { AuthFeedback } from "@/components/auth/AuthFeedback";
import { AuthProgress } from "@/components/auth/AuthProgress";
import { OrganizationLogoUpload } from "@/components/auth/OrganizationLogoUpload";
import type { AuthenticatedOrganization } from "@/types/auth";

interface OnboardingCompleteFormProps {
  organization: AuthenticatedOrganization | null;
  accountEmail: string;
  initialLookupError?: boolean;
}

export function OnboardingCompleteForm({
  organization,
  accountEmail,
  initialLookupError = false,
}: OnboardingCompleteFormProps) {
  const router = useRouter();
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [status, setStatus] = useState<
    "idle" | "uploading" | "completed" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [retryingLookup, setRetryingLookup] = useState(false);
  const [lookupFeedback, setLookupFeedback] = useState<string | null>(
    initialLookupError
      ? "A temporary database or network error prevented loading your organization profile. Retry below without creating a new account."
      : null
  );
  const [signingOut, setSigningOut] = useState(false);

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

  const handleRetryOrganizationLookup = async () => {
    if (retryingLookup) return;
    setRetryingLookup(true);
    setLookupFeedback(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.refresh();
        router.push("/login?error=session_expired");
        return;
      }

      const { data: orgRow, error: orgError } = await supabase
        .from("organizations")
        .select("id")
        .eq("owner_user_id", user.id)
        .maybeSingle();

      if (orgError) {
        setLookupFeedback(
          "Temporary database or network issue while checking your organization profile. Please try again in a moment."
        );
        return;
      }

      if (!orgRow) {
        setLookupFeedback(
          "Your organization profile is still not visible yet. Wait a few seconds and retry lookup — do not create a duplicate account."
        );
        return;
      }

      router.refresh();
    } catch {
      setLookupFeedback(
        "Network error while contacting NIPRIX services. Check your connection and retry."
      );
    } finally {
      setRetryingLookup(false);
    }
  };

  if (!organization) {
    return (
      <div className="space-y-6 py-2">
        <AuthProgress currentStep={2} />

        <div className="space-y-2 text-center">
          <h2 className="font-serif text-[30px] leading-tight text-[#10192A]">
            {initialLookupError
              ? "Unable to load organization profile"
              : "Organization provisioning pending"}
          </h2>
          <p className="text-[13.5px] leading-relaxed text-[#646E82]">
            Signed in as{" "}
            <span className="font-semibold text-[#10192A]">{accountEmail}</span>
            . Your account is authenticated; retry checking your provisioned
            organization profile below.
          </p>
        </div>

        <AuthFeedback
          tone={lookupFeedback ? "error" : "info"}
          title={
            lookupFeedback
              ? "Organization lookup unsuccessful"
              : "Waiting for organization profile"
          }
          message={
            lookupFeedback ??
            "Your account was authenticated, but your organization record is not yet loaded. Retry lookup below."
          }
        />

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleRetryOrganizationLookup}
            disabled={retryingLookup || signingOut}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1F2D7A] via-[#3448A8] to-[#5865C7] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(31,45,122,0.45)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            {retryingLookup ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking Organization...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                Retry Organization Lookup
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={retryingLookup || signingOut}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#D4CEC3] bg-white px-5 text-xs font-medium text-[#465166] transition-colors hover:bg-[#F5F2EB] hover:text-[#172338] disabled:opacity-60 cursor-pointer"
          >
            {signingOut ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Signing out...
              </>
            ) : (
              <>
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  const hasSavedLogo = Boolean(
    organization.logoPath && organization.logoPath.trim() && organization.logoUrl
  );

  const performLogoUpload = async () => {
    setErrorMessage(null);

    if (!logoFile && hasSavedLogo) {
      setStatus("completed");
      router.refresh();
      router.push("/dashboard");
      return;
    }

    const validation = validateOrganizationLogoFile(logoFile);
    if (!validation.valid || !logoFile) {
      setLogoError(
        validation.error ??
          "An organization logo (JPEG, PNG, or WebP) is required before continuing."
      );
      return;
    }

    setLogoError(null);
    setStatus("uploading");

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setStatus("error");
        setErrorMessage(
          "Your verification session is no longer active. Please sign in again."
        );
        return;
      }

      const result = await uploadOrganizationLogo(
        supabase,
        organization.id,
        logoFile
      );

      if (result.error || !result.path) {
        setStatus("error");
        setErrorMessage(
          result.error ??
            "Logo upload could not be confirmed. Your selected file is preserved so you can retry."
        );
        return;
      }

      setStatus("completed");
      router.refresh();
      router.push("/dashboard");
    } catch {
      setStatus("error");
      setErrorMessage(
        "A network error occurred while uploading your logo. Your selected image is preserved — please retry."
      );
    }
  };

  const handleUploadSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await performLogoUpload();
  };

  const isBusy = status === "uploading";

  return (
    <div className="space-y-6">
      <AuthProgress currentStep={3} />

      <div className="space-y-1.5 text-center">
        <h2 className="font-serif text-[28px] font-normal leading-tight tracking-[-0.015em] text-[#10192A] sm:text-[34px]">
          {status === "completed"
            ? "Setup completed"
            : "Upload your organization logo"}
        </h2>
        <p className="text-[13.5px] leading-relaxed text-[#646E82]">
          {hasSavedLogo
            ? "Your verified organization profile and logo are ready. You can update your logo below or enter your workspace."
            : "Your email is verified. An organization logo is required to complete onboarding and enter your NIPRIX workspace."}
        </p>
      </div>

      {/* Verified Organization Identity Card */}
      <div className="flex items-center gap-3.5 rounded-2xl border border-[#E5E0D7] bg-[#FAF8F4] p-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DDD7CC] bg-white p-1">
          {organization.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={organization.logoUrl}
              alt={`${organization.organizationName} logo`}
              className="h-full w-full object-contain"
            />
          ) : (
            <Building2 className="h-5 w-5 text-[#465BC5]" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm font-semibold text-[#10192A]">
            {organization.organizationName}
          </p>
          <p className="truncate text-xs text-[#646E82]">{accountEmail}</p>
        </div>
        <span className="shrink-0 rounded-full border border-[#BCE3CE] bg-[#ECF7F1] px-2.5 py-0.5 text-[11px] font-medium text-[#157347]">
          Active
        </span>
      </div>

      {status === "uploading" && (
        <AuthFeedback
          tone="info"
          title="Logo upload in progress..."
          message="Saving your organization logo and updating your workspace profile."
        />
      )}

      {status === "completed" && (
        <AuthFeedback
          tone="success"
          title="Organization setup completed"
          message="Your organization branding has been verified. Redirecting to your organizer dashboard..."
        />
      )}

      {status === "error" && errorMessage && (
        <AuthFeedback
          tone="error"
          title="Could not save logo"
          message={errorMessage}
          onRetry={logoFile ? performLogoUpload : undefined}
          retryLabel="Retry logo upload"
        />
      )}

      {status !== "completed" ? (
        <form onSubmit={handleUploadSubmit} className="space-y-5">
          <OrganizationLogoUpload
            file={logoFile}
            onFileChange={setLogoFile}
            error={logoError}
            onValidationError={setLogoError}
            disabled={isBusy}
            label={
              hasSavedLogo
                ? "Replace Organization Logo (optional)"
                : "Select Organization Logo"
            }
            required={!hasSavedLogo}
          />

          <motion.button
            type="submit"
            disabled={isBusy}
            whileHover={isBusy ? undefined : { y: -1 }}
            whileTap={isBusy ? undefined : { scale: 0.99 }}
            transition={MOTION_TRANSITION.spring}
            className="flex h-11.5 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1F2D7A] via-[#3448A8] to-[#5865C7] px-6 text-[14px] font-semibold text-white shadow-[0_12px_26px_-10px_rgba(31,45,122,0.55)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading Logo...
              </>
            ) : hasSavedLogo && !logoFile ? (
              <>
                Continue to Dashboard
                <ArrowRight className="h-4 w-4" />
              </>
            ) : (
              <>
                Save Logo &amp; Continue
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </motion.button>
        </form>
      ) : (
        <div className="flex justify-center pt-1">
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1F2D7A] via-[#3448A8] to-[#5865C7] px-6 text-sm font-semibold text-white shadow-[0_12px_26px_-10px_rgba(31,45,122,0.55)]"
          >
            <CheckCircle2 className="h-4 w-4" />
            Enter Organizer Workspace
          </Link>
        </div>
      )}
    </div>
  );
}
