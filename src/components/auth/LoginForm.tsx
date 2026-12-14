"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Send,
} from "lucide-react";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import {
  loginSchema,
  mapSupabaseAuthError,
  type FriendlyAuthError,
  type LoginFormValues,
} from "@/lib/auth/validation";
import { MOTION_TRANSITION } from "@/lib/motion";
import { AuthFeedback } from "@/components/auth/AuthFeedback";
import { cn } from "@/lib/utils";

interface LoginFormProps {
  initialErrorCode?: string;
}

function getInitialRouteError(
  errorCode: string | undefined
): FriendlyAuthError | null {
  if (!errorCode) return null;

  if (errorCode === "invalid_code" || errorCode === "verification_failed") {
    return {
      code: "session_expired",
      title: "Verification link expired or invalid",
      message:
        "That verification link could not be validated. Sign in below or request a new confirmation email.",
    };
  }

  if (errorCode === "missing_code") {
    return {
      code: "session_expired",
      title: "Verification link incomplete",
      message:
        "Your confirmation callback was missing a verification token. Sign in or request a new link.",
    };
  }

  if (errorCode === "session_expired") {
    return {
      code: "session_expired",
      title: "Session expired",
      message: "Your organizer session ended. Sign in again to continue.",
    };
  }

  return null;
}

export function LoginForm({ initialErrorCode }: LoginFormProps) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [statusState, setStatusState] = useState<
    "idle" | "authenticating" | "success"
  >("idle");
  const [authError, setAuthError] = useState<FriendlyAuthError | null>(() =>
    getInitialRouteError(initialErrorCode)
  );
  const [lookupFailedForAuthenticatedUser, setLookupFailedForAuthenticatedUser] =
    useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const isBusy = statusState !== "idle";

  const verifySessionAndNavigate = async () => {
    const supabase = createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setStatusState("idle");
      setLookupFailedForAuthenticatedUser(false);
      setAuthError({
        code: "session_expired",
        title: "Session verification failed",
        message: "Your session could not be confirmed. Please sign in again.",
      });
      return;
    }

    const { data: organization, error: orgError } = await supabase
      .from("organizations")
      .select("id, owner_user_id, logo_path, status")
      .eq("owner_user_id", user.id)
      .maybeSingle();

    if (orgError) {
      setStatusState("idle");
      setLookupFailedForAuthenticatedUser(true);
      setAuthError({
        code: "network",
        title: "Could not load organization profile",
        message:
          "You signed in successfully, but a temporary database or network error prevented checking your organization profile. Retry below.",
      });
      return;
    }

    setLookupFailedForAuthenticatedUser(false);
    setStatusState("success");
    router.refresh();

    if (!organization) {
      router.push("/onboarding/complete");
      return;
    }

    // Dashboard server layout enforces organization status & mandatory logo.
    router.push("/dashboard");
  };

  const handleRetryOrgLookup = async () => {
    setAuthError(null);
    setStatusState("authenticating");
    try {
      await verifySessionAndNavigate();
    } catch {
      setStatusState("idle");
      setAuthError({
        code: "network",
        title: "Network connection error",
        message:
          "Unable to reach NIPRIX database services. Check your connection and retry.",
      });
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    setResendMessage(null);
    setLookupFailedForAuthenticatedUser(false);
    setStatusState("authenticating");

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });

      if (error) {
        setStatusState("idle");
        setAuthError(mapSupabaseAuthError(error, "login"));
        return;
      }

      await verifySessionAndNavigate();
    } catch {
      setStatusState("idle");
      setAuthError({
        code: "network",
        title: "Network connection error",
        message:
          "Unable to connect to NIPRIX authentication servers. Check your internet connection and retry.",
      });
    }
  };

  const handleResendVerification = async () => {
    const email = getValues("email").trim();
    if (!email || resending) return;

    setResending(true);
    setResendMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setResendMessage(mapSupabaseAuthError(error, "resend").message);
      } else {
        setResendMessage(
          `Verification link sent to ${email}. Check your inbox to confirm your account.`
        );
      }
    } catch {
      setResendMessage(
        "Unable to send verification email right now. Please try again."
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-6 py-1">
      <div className="space-y-1.5 text-center">
        <span className="inline-flex items-center rounded-full border border-[#E5E0D7] bg-[#FAF8F4] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#27378C]">
          Organizer Access
        </span>
        <h2 className="pt-1 font-serif text-[2rem] font-normal leading-[1.08] tracking-[-0.015em] text-[#10192A] sm:text-[2.35rem]">
          Welcome back
        </h2>
        <p className="text-[13px] leading-relaxed text-[#5B6270] sm:text-[13.5px]">
          Sign in to manage your organization profile, events, and registration
          operations.
        </p>
      </div>

      {authError && (
        <AuthFeedback
          tone="error"
          title={authError.title}
          message={authError.message}
          onRetry={
            lookupFailedForAuthenticatedUser ? handleRetryOrgLookup : undefined
          }
          retryLabel="Retry organization lookup"
          action={
            authError.code === "email_not_confirmed" ? (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resending}
                className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 hover:opacity-80 cursor-pointer"
              >
                <Send className="h-3 w-3" />
                {resending ? "Sending..." : "Resend verification email"}
              </button>
            ) : undefined
          }
        />
      )}

      {resendMessage && (
        <AuthFeedback
          tone="info"
          title="Verification update"
          message={resendMessage}
        />
      )}

      {statusState === "authenticating" && (
        <AuthFeedback
          tone="info"
          title="Authenticating..."
          message="Verifying your credentials and loading your NIPRIX workspace."
        />
      )}

      {statusState === "success" && (
        <AuthFeedback
          tone="success"
          title="Login successful"
          message="Welcome back. Opening your organizer workspace..."
        />
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="login-email"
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
              id="login-email"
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

        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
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
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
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
          {errors.password && (
            <p role="alert" className="text-xs font-medium text-[#B42318]">
              {errors.password.message}
            </p>
          )}
        </div>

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
          className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-[12px] px-6 text-[14.5px] font-semibold text-white shadow-[0_14px_28px_-10px_rgba(30,40,122,0.52)] transition-all hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E3C96] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
        >
          {statusState === "authenticating" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : statusState === "success" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Opening Workspace...
            </>
          ) : (
            <>
              Sign In
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </motion.button>
      </form>

      <div className="border-t border-[#ECE7DD] pt-4 text-center">
        <p className="text-[13px] text-[#5D687D]">
          New to NIPRIX?{" "}
          <Link
            href="/signup"
            className="font-semibold text-[#27378C] transition-colors hover:text-[#1E287A] hover:underline underline-offset-4"
          >
            Create Organization
          </Link>
        </p>
      </div>
    </div>
  );
}
