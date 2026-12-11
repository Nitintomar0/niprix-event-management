"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { normalizeRegistrationField } from "@/lib/registration-form/validation";
import { formatEventDateRange, formatEventVenueLabel } from "@/lib/events/formatting";
import {
  getConfiguredSiteOrigin,
  validateEventSlug,
} from "@/lib/publishing/slug";
import {
  publicRegistrationSubmissionSchema,
  validateAndPreparePublicRegistration,
  type PublicRegistrationSubmissionInput,
} from "@/lib/registration/validation";
import { sendRegistrationConfirmationEmail } from "@/lib/email/resend";
import type { RegistrationFieldConfig } from "@/types/registration-form";

export type SubmitPublicRegistrationResult =
  | {
      ok: true;
      idempotentReplay: boolean;
      registrationCode: string;
      confirmationToken: string;
      confirmationPath: string;
      ticketCategoryName: string;
      eventName: string;
      emailStatus: "sent" | "failed" | "not_configured" | "pending";
      emailNotice?: string;
    }
  | {
      ok: false;
      code: string;
      error: string;
      fieldErrors?: Record<string, string>;
    };

interface AtomicRpcResponse {
  ok: boolean;
  code?: string;
  error?: string;
  idempotent_replay?: boolean;
  registration_id?: string;
  registration_code?: string;
  confirmation_token?: string;
  event_id?: string;
  event_name?: string;
  event_slug?: string;
  start_at?: string;
  end_at?: string;
  timezone?: string;
  event_mode?: "online" | "offline";
  venue_name?: string | null;
  venue_address?: string | null;
  organization_name?: string;
  ticket_category_name?: string;
  email_status?: "sent" | "failed" | "not_configured" | "pending";
}

function isMissingRpcError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    Boolean(error.message?.includes("submit_public_registration"))
  );
}

async function computeRequesterFingerprint(
  headerStore: Headers
): Promise<string | null> {
  const forwarded = headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const realIp = headerStore.get("x-real-ip")?.trim() ?? "";
  const ua = headerStore.get("user-agent")?.trim() ?? "";
  const source = forwarded || realIp || ua;
  if (!source) return null;

  // Store only a salted cryptographic digest; raw IP addresses are never stored.
  return createHash("sha256")
    .update(`niprix-reg-rl:${source}:${ua.slice(0, 80)}`)
    .digest("hex");
}

function resolveRequestOrigin(headerStore: Headers): string | null {
  const configured = getConfiguredSiteOrigin();
  if (configured) return configured;

  const host = headerStore.get("x-forwarded-host") || headerStore.get("host");
  if (!host) return null;
  const proto =
    headerStore.get("x-forwarded-proto") ||
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");
  return `${proto}://${host}`;
}

export async function submitPublicRegistrationAction(
  rawInput: PublicRegistrationSubmissionInput
): Promise<SubmitPublicRegistrationResult> {
  const parsed = publicRegistrationSubmissionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation_error",
      error:
        parsed.error.issues[0]?.message ??
        "Please review your registration details and try again.",
    };
  }

  // Silent honeypot check for automated bot submissions
  if (parsed.data.honeypot.trim().length > 0) {
    return {
      ok: false,
      code: "spam_detected",
      error: "Unable to process registration request. Please try again cleanly.",
    };
  }

  const slugCheck = validateEventSlug(parsed.data.slug);
  if (!slugCheck.ok) {
    return {
      ok: false,
      code: "event_not_found",
      error: "Event not found.",
    };
  }

  const slug = slugCheck.slug;
  const supabase = createPublicClient();
  const headerStore = await headers();
  const requesterFingerprint = await computeRequesterFingerprint(headerStore);

  // Re-fetch authoritative published event + active registration form fields
  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select("id, status, registration_open")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (eventError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to process registration right now. Please try again.",
    };
  }

  if (!eventRow || eventRow.status !== "published") {
    return {
      ok: false,
      code: "event_not_published",
      error: "This event is not currently accepting registrations.",
    };
  }

  if (!eventRow.registration_open) {
    return {
      ok: false,
      code: "registration_closed",
      error: "Registrations are currently closed for this event.",
    };
  }

  const { data: formRow, error: formError } = await supabase
    .from("registration_forms")
    .select("id, is_active")
    .eq("event_id", eventRow.id)
    .eq("is_active", true)
    .maybeSingle();

  if (formError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to verify registration form right now. Please try again.",
    };
  }

  if (!formRow) {
    return {
      ok: false,
      code: "form_unavailable",
      error: "Registrations are currently unavailable for this event.",
    };
  }

  const { data: fieldRows, error: fieldsError } = await supabase
    .from("registration_fields")
    .select(
      "id, field_key, label, field_type, is_required, options, validation_rules, sort_order, is_enabled"
    )
    .eq("registration_form_id", formRow.id)
    .eq("is_enabled", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (fieldsError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to validate registration fields right now. Please try again.",
    };
  }

  const enabledFields: RegistrationFieldConfig[] = (fieldRows ?? [])
    .map((row) => normalizeRegistrationField(row))
    .filter((f): f is RegistrationFieldConfig => f !== null && f.isEnabled);

  const serverCheck = validateAndPreparePublicRegistration({
    enabledFields,
    answers: parsed.data.answers,
    fallbackName: parsed.data.fallbackName,
    fallbackEmail: parsed.data.fallbackEmail,
  });

  if (!serverCheck.ok) {
    return {
      ok: false,
      code: serverCheck.code,
      error: serverCheck.error,
      fieldErrors: serverCheck.fieldErrors,
    };
  }

  const {
    participantName,
    participantEmail,
    participantPhone,
    rpcAnswers,
  } = serverCheck.data;

  // Execute atomic PostgreSQL transaction (event FOR UPDATE -> ticket FOR UPDATE)
  const { data: rpcRaw, error: rpcError } = await supabase.rpc(
    "submit_public_registration",
    {
      p_slug: slug,
      p_ticket_category_id: parsed.data.ticketCategoryId,
      p_idempotency_key: parsed.data.idempotencyKey,
      p_participant_name: participantName,
      p_email: participantEmail,
      p_phone: participantPhone,
      p_answers: rpcAnswers,
      p_requester_fingerprint: requesterFingerprint,
    }
  );

  if (rpcError) {
    if (isMissingRpcError(rpcError)) {
      return {
        ok: false,
        code: "migration_required",
        error:
          "Registration database setup is pending manual migration `20261210000600_atomic_registration_and_confirmation.sql`.",
      };
    }
    return {
      ok: false,
      code: "database_error",
      error: "Unable to complete registration right now. Please try again.",
    };
  }

  const rpcResult = (rpcRaw ?? null) as AtomicRpcResponse | null;
  if (!rpcResult || !rpcResult.ok) {
    return {
      ok: false,
      code: rpcResult?.code ?? "registration_failed",
      error:
        rpcResult?.error ??
        "Unable to complete registration right now. Please try again.",
    };
  }

  const registrationId = rpcResult.registration_id ?? "";
  const registrationCode = rpcResult.registration_code ?? "";
  const confirmationToken = rpcResult.confirmation_token ?? "";
  const confirmationPath = `/event/${slug}/confirmation/${confirmationToken}`;
  const ticketCategoryName = rpcResult.ticket_category_name ?? "General Pass";
  const eventName = rpcResult.event_name ?? "NIPRIX Event";
  const isReplay = Boolean(rpcResult.idempotent_replay);

  if (isReplay) {
    return {
      ok: true,
      idempotentReplay: true,
      registrationCode,
      confirmationToken,
      confirmationPath,
      ticketCategoryName,
      eventName,
      emailStatus: rpcResult.email_status ?? "pending",
    };
  }

  // Dispatch Resend email AFTER commit; never roll back a reserved seat if email fails.
  const requestOrigin = resolveRequestOrigin(headerStore);
  const confirmationUrl = requestOrigin
    ? `${requestOrigin}${confirmationPath}`
    : confirmationPath;

  const { dateLabel, timeLabel } = formatEventDateRange(
    rpcResult.start_at ?? new Date().toISOString(),
    rpcResult.end_at ?? new Date().toISOString(),
    rpcResult.timezone ?? "UTC"
  );
  const venueLabel = formatEventVenueLabel({
    eventMode: rpcResult.event_mode === "online" ? "online" : "offline",
    venueName: rpcResult.venue_name ?? null,
    venueAddress: rpcResult.venue_address ?? null,
  });

  const emailDispatch = await sendRegistrationConfirmationEmail({
    toEmail: participantEmail,
    participantName,
    registrationCode,
    eventName,
    organizationName: rpcResult.organization_name ?? "Event Organizer",
    ticketCategoryName,
    dateTimeLabel: `${dateLabel} · ${timeLabel} (${rpcResult.timezone ?? "UTC"})`,
    venueLabel,
    confirmationUrl,
  });

  const finalEmailStatus = emailDispatch.status;
  await supabase.rpc("record_registration_email_delivery", {
    p_registration_id: registrationId,
    p_confirmation_token: confirmationToken,
    p_status: finalEmailStatus,
    p_provider_message_id:
      emailDispatch.status === "sent" ? emailDispatch.messageId : null,
    p_error_message:
      emailDispatch.status === "failed"
        ? emailDispatch.error
        : emailDispatch.status === "not_configured"
          ? emailDispatch.reason
          : null,
  });

  revalidatePath(`/event/${slug}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath(`/dashboard/events/${eventRow.id}/tickets`);

  return {
    ok: true,
    idempotentReplay: false,
    registrationCode,
    confirmationToken,
    confirmationPath,
    ticketCategoryName,
    eventName,
    emailStatus: finalEmailStatus,
    emailNotice:
      emailDispatch.status === "failed"
        ? "Your seat is confirmed, though automated email delivery encountered an error."
        : emailDispatch.status === "not_configured"
          ? "Your seat is confirmed. Email delivery is not configured in this environment."
          : undefined,
  };
}
