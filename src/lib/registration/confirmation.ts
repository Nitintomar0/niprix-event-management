import { createPublicClient } from "@/lib/supabase/public";
import { formatEventDateRange } from "@/lib/events/formatting";
import { validateEventSlug } from "@/lib/publishing/slug";

export const CONFIRMATION_TOKEN_REGEX = /^[0-9a-f]{32,64}$/;

export interface SanitizedRegistrationConfirmation {
  registrationCode: string;
  registrationStatus:
    | "pending"
    | "confirmed"
    | "checked_in"
    | "waitlisted"
    | "cancelled";
  createdAt: string;
  eventName: string;
  eventSlug: string;
  dateLabel: string;
  timeLabel: string;
  timezone: string;
  eventMode: "online" | "offline";
  venueName: string | null;
  organizationName: string;
  ticketCategoryName: string;
  emailStatus: "pending" | "sent" | "failed" | "not_configured";
}

export type ConfirmationLookupResult =
  | { ok: true; confirmation: SanitizedRegistrationConfirmation }
  | { ok: false; kind: "not_found" | "database_error" | "migration_required" };

function isMissingRpcError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    Boolean(error.message?.includes("get_public_registration_confirmation"))
  );
}

interface ConfirmationRpcRow {
  registration_id: string;
  registration_code: string;
  registration_status: string;
  created_at: string;
  event_name: string;
  event_slug: string;
  start_at: string;
  end_at: string;
  timezone: string;
  event_mode: string;
  venue_name: string | null;
  organization_name: string;
  ticket_category_name: string;
  email_status: string;
}

/**
 * Resolves strictly non-PII confirmation pass details for `/event/[slug]/confirmation/[token]`.
 * Never selects participant email, phone, address, or custom answers.
 */
export async function getSanitizedRegistrationConfirmation(
  rawSlug: string,
  rawToken: string
): Promise<ConfirmationLookupResult> {
  const slugCheck = validateEventSlug(rawSlug);
  if (!slugCheck.ok) {
    return { ok: false, kind: "not_found" };
  }

  const token = rawToken.trim().toLowerCase();
  if (!CONFIRMATION_TOKEN_REGEX.test(token)) {
    return { ok: false, kind: "not_found" };
  }

  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc(
    "get_public_registration_confirmation",
    {
      p_slug: slugCheck.slug,
      p_confirmation_token: token,
    }
  );

  if (error) {
    if (isMissingRpcError(error)) {
      return { ok: false, kind: "migration_required" };
    }
    return { ok: false, kind: "database_error" };
  }

  const rows = (data ?? []) as ConfirmationRpcRow[];
  const row = rows[0];
  if (!row) {
    return { ok: false, kind: "not_found" };
  }

  const { dateLabel, timeLabel } = formatEventDateRange(
    row.start_at,
    row.end_at,
    row.timezone
  );

  return {
    ok: true,
    confirmation: {
      registrationCode: row.registration_code,
      registrationStatus:
        row.registration_status as SanitizedRegistrationConfirmation["registrationStatus"],
      createdAt: row.created_at,
      eventName: row.event_name,
      eventSlug: row.event_slug,
      dateLabel,
      timeLabel,
      timezone: row.timezone,
      eventMode: row.event_mode === "online" ? "online" : "offline",
      venueName: row.venue_name,
      organizationName: row.organization_name,
      ticketCategoryName: row.ticket_category_name,
      emailStatus:
        (row.email_status as SanitizedRegistrationConfirmation["emailStatus"]) ||
        "pending",
    },
  };
}
