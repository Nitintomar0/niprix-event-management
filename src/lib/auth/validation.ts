import { z } from "zod";

export const MAX_DESCRIPTION_LENGTH = 300;
export const MIN_PASSWORD_LENGTH = 8;

const PHONE_REGEX = /^\+?[0-9\s\-()]{10,20}$/;

/**
 * Counts numeric digits in a phone string so formatting characters
 * do not satisfy minimum length checks on their own.
 */
function hasValidPhoneDigitCount(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

export function normalizePhoneInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const digitsOnly = trimmed.replace(/\D/g, "");
  if (!trimmed.startsWith("+") && digitsOnly.length === 10) {
    return `+91 ${digitsOnly.slice(0, 5)} ${digitsOnly.slice(5)}`;
  }

  return trimmed;
}

export const signupSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters.")
    .max(120, "Organization name must be 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Enter a valid organization email address."),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required.")
    .refine((value) => PHONE_REGEX.test(value), {
      message: "Enter a valid phone number (for example +91 98765 43210).",
    })
    .refine(hasValidPhoneDigitCount, {
      message: "Phone number must contain between 10 and 15 digits.",
    }),
  description: z
    .string()
    .trim()
    .min(10, "Please provide a brief description (at least 10 characters).")
    .max(
      MAX_DESCRIPTION_LENGTH,
      `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`
    ),
  password: z
    .string()
    .min(
      MIN_PASSWORD_LENGTH,
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
    )
    .max(128, "Password must be 128 characters or fewer."),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export type SignupFormValues = z.infer<typeof signupSchema>;
export type LoginFormValues = z.infer<typeof loginSchema>;

export const organizationSettingsSchema = signupSchema.omit({ password: true });
export type OrganizationSettingsFormValues = z.infer<
  typeof organizationSettingsSchema
>;

export interface FriendlyAuthError {
  title: string;
  message: string;
  code:
    | "duplicate_email"
    | "invalid_credentials"
    | "email_not_confirmed"
    | "rate_limited"
    | "network"
    | "session_expired"
    | "generic";
}

/**
 * Maps Supabase Auth errors into safe, actionable user messages without
 * exposing internal error stacks or database internals.
 */
export function mapSupabaseAuthError(
  error: { message?: string; code?: string; status?: number } | null | undefined,
  context: "signup" | "login" | "resend" = "login"
): FriendlyAuthError {
  const rawMessage = error?.message?.toLowerCase() ?? "";
  const rawCode = error?.code?.toLowerCase() ?? "";
  const status = error?.status;

  if (
    rawMessage.includes("already registered") ||
    rawMessage.includes("already exists") ||
    rawCode === "user_already_exists" ||
    rawCode === "email_exists"
  ) {
    return {
      code: "duplicate_email",
      title: "Account already exists",
      message:
        "An organization account with this email is already registered. Sign in with your existing password instead.",
    };
  }

  if (
    rawMessage.includes("email not confirmed") ||
    rawCode === "email_not_confirmed"
  ) {
    return {
      code: "email_not_confirmed",
      title: "Email verification required",
      message:
        "Verify your email address using the link sent to your inbox before signing in.",
    };
  }

  if (
    rawMessage.includes("invalid login credentials") ||
    rawCode === "invalid_credentials"
  ) {
    return {
      code: "invalid_credentials",
      title: "Invalid credentials",
      message:
        "The email address or password you entered did not match our records.",
    };
  }

  if (
    status === 429 ||
    rawCode === "over_request_rate_limit" ||
    rawCode === "over_email_send_rate_limit" ||
    rawMessage.includes("rate limit") ||
    rawMessage.includes("too many requests")
  ) {
    return {
      code: "rate_limited",
      title: "Too many attempts",
      message:
        "Please wait a minute before trying again so we can protect your account.",
    };
  }

  if (
    rawMessage.includes("failed to fetch") ||
    rawMessage.includes("networkerror") ||
    rawMessage.includes("network request failed") ||
    rawMessage.includes("fetch")
  ) {
    return {
      code: "network",
      title: "Connection interrupted",
      message:
        "We could not reach the authentication service. Check your network connection and retry.",
    };
  }

  if (rawMessage.includes("password") && rawMessage.includes("weak")) {
    return {
      code: "generic",
      title: "Choose a stronger password",
      message:
        "Please choose a stronger password with at least 8 characters including letters and numbers.",
    };
  }

  return {
    code: "generic",
    title:
      context === "signup"
        ? "Could not create organization"
        : context === "resend"
          ? "Could not resend verification email"
          : "Sign-in unsuccessful",
    message:
      context === "signup"
        ? "We could not complete your organization signup right now. Please review your details and try again."
        : context === "resend"
          ? "We could not resend the confirmation email right now. Please try again shortly."
          : "We could not verify your sign-in right now. Please try again.",
  };
}
