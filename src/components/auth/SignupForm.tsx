"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlignLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  Phone,
  RefreshCw,
  Send,
} from "lucide-react";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import {
  uploadOrganizationLogo,
  validateOrganizationLogoFile,
} from "@/lib/supabase/storage";
import {
  MAX_DESCRIPTION_LENGTH,
  mapSupabaseAuthError,
  normalizePhoneInput,
  signupSchema,
  type FriendlyAuthError,
  type SignupFormValues,
} from "@/lib/auth/validation";
import { MOTION_TRANSITION } from "@/lib/motion";
import { AuthFeedback } from "@/components/auth/AuthFeedback";
import { AuthProgress } from "@/components/auth/AuthProgress";
import { OrganizationLogoUpload } from "@/components/auth/OrganizationLogoUpload";
import { cn } from "@/lib/utils";

type SignupStage =
  | "form"
  | "creating_account"
  | "provisioning_recovery"
  | "uploading_logo"
  | "logo_recovery"
  | "needs_verification"
  | "completed";

export function SignupForm() {
  const router = useRouter();
  const [stage, setStage] = useState<SignupStage>("form");
  const [showPassword, setShowPassword] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<FriendlyAuthError | null>(null);
  const [verifiedOrgId, setVerifiedOrgId] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string>("");
  const [provisioningMessage, setProvisioningMessage] = useState<string>("");
  const [retryingProvisioning, setRetryingProvisioning] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string>("");
  const [resendState, setResendState] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    mode: "onTouched",
    defaultValues: {
      organizationName: "",
      email: "",
      phone: "",
      description: "",
      password: "",
    },
  });

  const descriptionValue = useWatch({
    control,
    name: "description",
    defaultValue: "",
  });

  const isBusy = stage === "creating_account" || stage === "uploading_logo";

  const progressStep: 1 | 2 | 3 =
    stage === "completed"
      ? 3
      : stage === "uploading_logo" ||
          stage === "needs_verification" ||
          stage === "provisioning_recovery" ||
          stage === "logo_recovery"
        ? 2
        : 1;

  const handlePhoneFocus = () => {
    const current = getValues("phone");
    if (!current.trim()) {
      setValue("phone", "+91 ", { shouldValidate: false });
    }
  };

  const handlePhoneBlur = () => {
    const current = getValues("phone").trim();
    if (current === "+91" || current === "+") {
      setValue("phone", "", { shouldValidate: true });
      return;
    }
    const normalized = normalizePhoneInput(current);
    if (normalized !== current) {
      setValue("phone", normalized, { shouldValidate: true });
    }
  };

  const completeLogoUploadAndRedirect = async (orgId: string, file: File) => {
    const supabase = createClient();
    setStage("uploading_logo");
    setAuthError(null);

    const uploadResult = await uploadOrganizationLogo(supabase, orgId, file);
    if (uploadResult.error || !uploadResult.path) {
      setStage("logo_recovery");
      setAuthError({
        code: "generic",
        title: "Account created, logo upload needed",
        message:
          uploadResult.error ??
          "Your selected logo could not be uploaded yet. Retry upload below — your file is preserved.",
      });
      return;
    }

    setStage("completed");
    router.refresh();
    router.push("/dashboard");
  };

  const checkProvisionedOrganization = async (selectedFile: File | null) => {
    const supabase = createClient();

    const {
      data: { user: verifiedUser },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !verifiedUser) {
      setStage("provisioning_recovery");
      setProvisioningMessage(
        "Your account was created, but we could not verify your active session. Retry checking below or continue to onboarding."
      );
      return;
    }

    setVerifiedEmail(verifiedUser.email ?? getValues("email").trim());

    const { data: orgRecord, error: orgError } = await supabase
      .from("organizations")
      .select("id, status")
      .eq("owner_user_id", verifiedUser.id)
      .maybeSingle();

    if (orgError) {
      setStage("provisioning_recovery");
      setProvisioningMessage(
        "Your organizer account is signed in, but a temporary database or network issue prevented verifying your organization profile. Retry lookup below — do not register again."
      );
      return;
    }

    if (!orgRecord?.id) {
      setStage("provisioning_recovery");
      setProvisioningMessage(
        "Your organizer account is active, and we are waiting for your organization profile to appear. Retry lookup below or continue to onboarding."
      );
      return;
    }

    if (orgRecord.status !== "active") {
      router.refresh();
      router.push("/dashboard");
      return;
    }

    setVerifiedOrgId(orgRecord.id);

    if (selectedFile) {
      await completeLogoUploadAndRedirect(orgRecord.id, selectedFile);
      return;
    }

    setStage("logo_recovery");
  };

  const handleRetryProvisioning = async () => {
    if (retryingProvisioning) return;
    setRetryingProvisioning(true);
    try {
      await checkProvisionedOrganization(logoFile);
    } catch {
      setProvisioningMessage(
        "Unable to reach NIPRIX database services right now. Please check your connection and retry."
      );
    } finally {
      setRetryingProvisioning(false);
    }
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (!verifiedOrgId) {
      const logoCheck = validateOrganizationLogoFile(logoFile);
      if (!logoCheck.valid) {
        setLogoError(logoCheck.error ?? "Organization logo is required.");
      } else {
        setLogoError(null);
      }
    }
    return handleSubmit(onSubmit)(event);
  };

  const onSubmit = async (values: SignupFormValues) => {
    setAuthError(null);

    if (verifiedOrgId && logoFile) {
      const validation = validateOrganizationLogoFile(logoFile);
      if (!validation.valid) {
        setLogoError(validation.error ?? "Please select a valid logo image.");
        return;
      }
      await completeLogoUploadAndRedirect(verifiedOrgId, logoFile);
      return;
    }

    const logoCheck = validateOrganizationLogoFile(logoFile);
    if (!logoCheck.valid || !logoFile) {
      setLogoError(logoCheck.error ?? "Organization logo is required.");
      return;
    }

    setLogoError(null);
    setStage("creating_account");

    try {
      const supabase = createClient();
      const normalizedPhone = normalizePhoneInput(values.phone);
      const emailRedirectTo = `${window.location.origin}/auth/callback`;

      const { data, error } = await supabase.auth.signUp({
        email: values.email.trim(),
        password: values.password,
        options: {
          data: {
            organization_name: values.organizationName.trim(),
            phone: normalizedPhone,
            description: values.description.trim(),
          },
          emailRedirectTo,
        },
      });

      if (error) {
        setStage("form");
        setAuthError(mapSupabaseAuthError(error, "signup"));
        return;
      }

      // Supabase returns empty identities array when an account already exists
      // and email confirmation is enabled.
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setStage("form");
        setAuthError({
          code: "duplicate_email",
          title: "Account already exists",
          message:
            "An organization account with this email is already registered. Sign in instead.",
        });
        return;
      }

      // Case B: Email confirmation required -> no authenticated session yet.
      if (!data.session) {
        setPendingEmail(values.email.trim());
        setStage("needs_verification");
        return;
      }

      // Case A: Authenticated session exists -> verify user & provisioned org.
      await checkProvisionedOrganization(logoFile);
    } catch {
      setStage("form");
      setAuthError({
        code: "network",
        title: "Network connection error",
        message:
          "We could not connect to NIPRIX authentication services. Check your connection and try again.",
      });
    }
  };

  const handleResendVerification = async () => {
    if (!pendingEmail || resendState === "sending") return;
    setResendState("sending");
    setResendMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        const mapped = mapSupabaseAuthError(error, "resend");
        setResendState("error");
        setResendMessage(mapped.message);
        return;
      }

      setResendState("sent");
      setResendMessage(
        "A fresh verification link has been sent. Please check your inbox and spam folder."
      );
    } catch {
      setResendState("error");
      setResendMessage(
        "Unable to reach the authentication server right now. Please try again."
      );
    }
  };

  if (stage === "provisioning_recovery") {
    return (
      <div className="space-y-6 py-2">
        <AuthProgress currentStep={2} />

        <div className="space-y-2 text-center">
          <h2 className="font-serif text-[28px] leading-tight text-[#10192A] sm:text-[32px]">
            Confirming your organization setup
          </h2>
          <p className="text-[13.5px] leading-relaxed text-[#646E82]">
            Your organizer account{" "}
            {verifiedEmail ? (
              <span className="font-semibold text-[#10192A]">
                ({verifiedEmail})
              </span>
            ) : null}{" "}
            is already created. Do not submit signup again.
          </p>
        </div>

        <AuthFeedback
          tone="error"
          title="Organization profile lookup pending"
          message={provisioningMessage}
        />

        {logoFile && (
          <div className="rounded-xl border border-[#E5E0D7] bg-[#FAF8F4] px-4 py-3 text-xs text-[#465166]">
            Your selected logo (
            <span className="font-semibold text-[#10192A]">
              {logoFile.name}
            </span>
            ) is preserved and will upload automatically once organization
            lookup succeeds.
          </div>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleRetryProvisioning}
            disabled={retryingProvisioning}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1F2D7A] via-[#3448A8] to-[#5865C7] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(31,45,122,0.45)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            {retryingProvisioning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking Organization...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                Retry Organization Check
              </>
            )}
          </button>

          <Link
            href="/onboarding/complete"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#D4CEC3] bg-white px-5 text-sm font-medium text-[#172338] transition-colors hover:bg-[#F5F2EB]"
          >
            Continue to Onboarding
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  if (stage === "logo_recovery" && verifiedOrgId) {
    return (
      <div className="space-y-6 py-2">
        <AuthProgress currentStep={2} />

        <div className="space-y-1.5 text-center">
          <h2 className="font-serif text-[28px] leading-tight text-[#10192A] sm:text-[32px]">
            Finish uploading your organization logo
          </h2>
          <p className="text-[13.5px] leading-relaxed text-[#646E82]">
            Your account and organization profile are created. Complete the
            logo upload below to enter your dashboard.
          </p>
        </div>

        {authError && (
          <AuthFeedback
            tone="error"
            title={authError.title}
            message={authError.message}
          />
        )}

        <OrganizationLogoUpload
          file={logoFile}
          onFileChange={setLogoFile}
          error={logoError}
          onValidationError={setLogoError}
          disabled={isBusy}
        />

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              const validation = validateOrganizationLogoFile(logoFile);
              if (!validation.valid || !logoFile) {
                setLogoError(
                  validation.error ?? "Please select a valid organization logo."
                );
                return;
              }
              setLogoError(null);
              void completeLogoUploadAndRedirect(verifiedOrgId, logoFile);
            }}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1F2D7A] via-[#3448A8] to-[#5865C7] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(31,45,122,0.45)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Retry Logo Upload
          </button>

          <Link
            href="/onboarding/complete"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#D4CEC3] bg-white px-5 text-sm font-medium text-[#172338] transition-colors hover:bg-[#F5F2EB]"
          >
            Open Onboarding
          </Link>
        </div>
      </div>
    );
  }

  if (stage === "needs_verification") {
    return (
      <div className="space-y-6">
        <AuthProgress currentStep={2} />

        <div className="mx-auto max-w-md space-y-4 pt-2 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#CFD7F2] bg-[#EEF1FA] text-[#2B3E9E]">
            <MailCheck className="h-7 w-7" strokeWidth={1.7} />
          </div>

          <h2 className="font-serif text-[30px] leading-tight text-[#10192A]">
            Verify your organization email
          </h2>

          <p className="text-sm leading-relaxed text-[#525D73]">
            We sent a confirmation link to{" "}
            <span className="font-semibold text-[#10192A]">{pendingEmail}</span>
            . Open the link in your inbox to activate your account.
          </p>

          <div className="rounded-xl border border-[#E5E0D7] bg-[#FAF8F4] p-4 text-left text-xs leading-relaxed text-[#465166]">
            <p className="font-display font-semibold text-[#172338]">
              Next step after verification:
            </p>
            <p className="mt-1">
              For your security, Storage uploads require an active verified
              session. Once you confirm your email, you&apos;ll land directly on
              the onboarding completion page to upload your organization logo
              and launch your dashboard.
            </p>
          </div>

          {resendState === "sent" && resendMessage && (
            <AuthFeedback
              tone="success"
              title="Verification email sent"
              message={resendMessage}
            />
          )}

          {resendState === "error" && resendMessage && (
            <AuthFeedback
              tone="error"
              title="Could not resend email"
              message={resendMessage}
              onRetry={handleResendVerification}
            />
          )}

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resendState === "sending"}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#D4CEC3] bg-white px-4 text-sm font-medium text-[#172338] transition-colors hover:bg-[#F5F2EB] disabled:opacity-60 cursor-pointer"
            >
              {resendState === "sending" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 text-[#465BC5]" />
                  Resend Verification
                </>
              )}
            </button>

            <Link
              href="/login"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#233285] via-[#3448A8] to-[#5865C7] px-5 text-sm font-medium text-white shadow-[0_10px_24px_-8px_rgba(35,50,133,0.48)] transition-all hover:brightness-105"
            >
              Go to Sign in
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (stage === "completed") {
    return (
      <div className="space-y-6 py-4">
        <AuthProgress currentStep={3} />
        <div className="mx-auto max-w-md space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#BCE3CE] bg-[#ECF7F1] text-[#157347]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="font-serif text-[30px] leading-tight text-[#10192A]">
            Organization setup complete
          </h2>
          <p className="text-sm text-[#525D73]">
            Your NIPRIX workspace and organization branding are ready.
            Redirecting you to your organizer dashboard...
          </p>
          <div className="pt-2">
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#233285] via-[#3448A8] to-[#5865C7] px-6 text-sm font-medium text-white shadow-[0_10px_24px_-8px_rgba(35,50,133,0.48)]"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <AuthProgress currentStep={progressStep} />

      <div className="space-y-1.5 text-center">
        <h2 className="font-serif text-[2rem] font-normal leading-[1.08] tracking-[-0.015em] text-[#10192A] sm:text-[2.35rem]">
          Create your organization
        </h2>
        <p className="text-[13px] leading-relaxed text-[#5B6270] sm:text-[13.5px]">
          Set up your organization, create events, and manage registrations —
          all in one place.
        </p>
      </div>

      {authError && (
        <AuthFeedback
          tone="error"
          title={authError.title}
          message={authError.message}
          action={
            authError.code === "duplicate_email" ? (
              <Link
                href="/login"
                className="text-xs font-semibold underline underline-offset-4"
              >
                Sign in to existing account
              </Link>
            ) : undefined
          }
        />
      )}

      {isBusy && (
        <AuthFeedback
          tone="info"
          title={
            stage === "creating_account"
              ? "Creating organization..."
              : "Uploading organization logo..."
          }
          message={
            stage === "creating_account"
              ? "Setting up your organizer account and provisioning your NIPRIX organization."
              : "Securing your brand logo in NIPRIX Storage and linking it to your profile."
          }
        />
      )}

      <form onSubmit={handleFormSubmit} noValidate className="space-y-3.5">
        {/* ROW 1: Organization Name (full width) */}
        <div className="space-y-1">
          <label
            htmlFor="signup-org-name"
            className="block text-[12.5px] font-semibold text-[#172338]"
          >
            Organization Name <span className="text-[#C77B59]">*</span>
          </label>
          <div className="relative">
            <Building2
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647087]"
            />
            <input
              id="signup-org-name"
              type="text"
              autoComplete="organization"
              placeholder="e.g. NIPRIX Events"
              disabled={isBusy}
              aria-invalid={Boolean(errors.organizationName)}
              {...register("organizationName")}
              className={cn(
                "h-11 w-full rounded-[10px] border bg-white pl-10 pr-3.5 text-[13.5px] text-[#10192A] shadow-[0_1px_2px_rgba(16,25,42,0.03)] transition-all placeholder:text-[#98A0B0] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-[#F5F2EB]/60",
                errors.organizationName
                  ? "border-[#D95D4B] focus-visible:border-[#D95D4B] focus-visible:ring-[#D95D4B]/20"
                  : "border-[#DCD7CD] focus-visible:border-[#2E3C96] focus-visible:ring-[#2E3C96]/18"
              )}
            />
          </div>
          {errors.organizationName && (
            <p role="alert" className="text-xs font-medium text-[#B42318]">
              {errors.organizationName.message}
            </p>
          )}
        </div>

        {/* ROW 2: Email Address (left) & Phone Number (right) */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="signup-email"
              className="block text-[12.5px] font-semibold text-[#172338]"
            >
              Email Address <span className="text-[#C77B59]">*</span>
            </label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647087]"
              />
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                placeholder="you@organization.com"
                disabled={isBusy}
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
                className={cn(
                  "h-11 w-full rounded-[10px] border bg-white pl-10 pr-3.5 text-[13.5px] text-[#10192A] shadow-[0_1px_2px_rgba(16,25,42,0.03)] transition-all placeholder:text-[#98A0B0] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-[#F5F2EB]/60",
                  errors.email
                    ? "border-[#D95D4B] focus-visible:border-[#D95D4B] focus-visible:ring-[#D95D4B]/20"
                    : "border-[#DCD7CD] focus-visible:border-[#2E3C96] focus-visible:ring-[#2E3C96]/18"
                )}
              />
            </div>
            {errors.email && (
              <p role="alert" className="text-xs font-medium text-[#B42318]">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="signup-phone"
              className="block text-[12.5px] font-semibold text-[#172338]"
            >
              Phone Number <span className="text-[#C77B59]">*</span>
            </label>
            <div className="relative">
              <Phone
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647087]"
              />
              <input
                id="signup-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                disabled={isBusy}
                aria-invalid={Boolean(errors.phone)}
                {...register("phone", {
                  onBlur: handlePhoneBlur,
                })}
                onFocus={handlePhoneFocus}
                className={cn(
                  "h-11 w-full rounded-[10px] border bg-white pl-10 pr-3.5 text-[13.5px] text-[#10192A] shadow-[0_1px_2px_rgba(16,25,42,0.03)] transition-all placeholder:text-[#98A0B0] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-[#F5F2EB]/60",
                  errors.phone
                    ? "border-[#D95D4B] focus-visible:border-[#D95D4B] focus-visible:ring-[#D95D4B]/20"
                    : "border-[#DCD7CD] focus-visible:border-[#2E3C96] focus-visible:ring-[#2E3C96]/18"
                )}
              />
            </div>
            {errors.phone && (
              <p role="alert" className="text-xs font-medium text-[#B42318]">
                {errors.phone.message}
              </p>
            )}
          </div>
        </div>

        {/* ROW 3: Description (full width + live 0 / 300 counter) */}
        <div className="space-y-1">
          <label
            htmlFor="signup-description"
            className="block text-[12.5px] font-semibold text-[#172338]"
          >
            Description <span className="text-[#C77B59]">*</span>
          </label>
          <div className="relative">
            <AlignLeft
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#647087]"
            />
            <textarea
              id="signup-description"
              rows={3}
              maxLength={MAX_DESCRIPTION_LENGTH}
              placeholder="Tell us about your organization, its focus, and the kind of events you plan..."
              disabled={isBusy}
              aria-invalid={Boolean(errors.description)}
              {...register("description")}
              className={cn(
                "min-h-[86px] w-full resize-none rounded-[10px] border bg-white py-2.5 pl-10 pr-3.5 text-[13.5px] leading-relaxed text-[#10192A] shadow-[0_1px_2px_rgba(16,25,42,0.03)] transition-all placeholder:text-[#98A0B0] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-[#F5F2EB]/60",
                errors.description
                  ? "border-[#D95D4B] focus-visible:border-[#D95D4B] focus-visible:ring-[#D95D4B]/20"
                  : "border-[#DCD7CD] focus-visible:border-[#2E3C96] focus-visible:ring-[#2E3C96]/18"
              )}
            />
          </div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-h-4">
              {errors.description && (
                <p role="alert" className="text-xs font-medium text-[#B42318]">
                  {errors.description.message}
                </p>
              )}
            </div>
            <span
              className={cn(
                "shrink-0 text-[11px] font-medium tabular-nums",
                (descriptionValue?.length ?? 0) >= MAX_DESCRIPTION_LENGTH
                  ? "text-[#C77B59]"
                  : "text-[#7A8499]"
              )}
            >
              {descriptionValue?.length ?? 0} / {MAX_DESCRIPTION_LENGTH}
            </span>
          </div>
        </div>

        {/* ROW 4: Password (full width + visibility toggle) */}
        <div className="space-y-1">
          <label
            htmlFor="signup-password"
            className="block text-[12.5px] font-semibold text-[#172338]"
          >
            Password <span className="text-[#C77B59]">*</span>
          </label>
          <div className="relative">
            <Lock
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647087]"
            />
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Create a password (minimum 8 characters)"
              disabled={isBusy}
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
              className={cn(
                "h-11 w-full rounded-[10px] border bg-white pl-10 pr-11 text-[13.5px] text-[#10192A] shadow-[0_1px_2px_rgba(16,25,42,0.03)] transition-all placeholder:text-[#98A0B0] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-[#F5F2EB]/60",
                errors.password
                  ? "border-[#D95D4B] focus-visible:border-[#D95D4B] focus-visible:ring-[#D95D4B]/20"
                  : "border-[#DCD7CD] focus-visible:border-[#2E3C96] focus-visible:ring-[#2E3C96]/18"
              )}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              disabled={isBusy}
              className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#647087] transition-colors hover:bg-[#F5F2EB] hover:text-[#10192A] cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password ? (
            <p role="alert" className="text-xs font-medium text-[#B42318]">
              {errors.password.message}
            </p>
          ) : (
            <p className="text-[11.5px] text-[#6E7789]">
              Minimum 8 characters — use a mix of letters and numbers.
            </p>
          )}
        </div>

        {/* ROW 5: Organization Logo upload (full width) */}
        <OrganizationLogoUpload
          file={logoFile}
          onFileChange={setLogoFile}
          error={logoError}
          onValidationError={setLogoError}
          disabled={isBusy}
        />

        {/* Primary CTA */}
        <motion.button
          type="submit"
          disabled={isBusy}
          whileHover={isBusy ? undefined : { y: -1 }}
          whileTap={isBusy ? undefined : { scale: 0.99 }}
          transition={MOTION_TRANSITION.spring}
          style={{
            background:
              "linear-gradient(90deg, #1E287A 0%, #313C8E 56%, #5C5296 100%)",
          }}
          className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-[12px] px-6 text-[14.5px] font-semibold text-white shadow-[0_14px_28px_-10px_rgba(30,40,122,0.52)] transition-all hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E3C96] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
        >
          {stage === "creating_account" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating Organization...
            </>
          ) : stage === "uploading_logo" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Uploading Logo...
            </>
          ) : (
            <>
              Create Organization
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </motion.button>
      </form>

      <p className="pt-0.5 text-center text-[13px] text-[#5D687D]">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[#2B3E9E] transition-colors hover:text-[#1F2D7A] hover:underline underline-offset-4"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
