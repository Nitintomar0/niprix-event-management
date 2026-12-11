"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isMissingColumnError } from "@/lib/supabase/schema-compat";
import {
  isValidEventMediaPathForOwner,
  removeAllEventMediaObjects,
} from "@/lib/supabase/storage";
import {
  MAX_EVENT_GALLERY_IMAGES,
  normalizeStringArray,
} from "@/lib/events/media-links";
import {
  eventServerPayloadSchema,
  generateBaseEventSlug,
  type EventServerPayload,
} from "@/lib/events/validation";

const uuidSchema = z.string().uuid("Invalid event identifier.");

export interface ActionErrorResult {
  ok: false;
  error: string;
  code?: string;
  fieldErrors?: Record<string, string>;
}

export type CreateEventResult =
  | {
      ok: true;
      eventId: string;
      slug: string;
      bonusFieldsWarning?: string;
    }
  | ActionErrorResult;

export type UpdateEventResult =
  | { ok: true; eventId: string }
  | ActionErrorResult;

export type SimpleEventActionResult =
  | { ok: true }
  | ActionErrorResult;

interface ActiveOrganizationContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  organizationId: string;
}

async function requireActiveOrganizationContext(): Promise<
  { ok: true; ctx: ActiveOrganizationContext } | ActionErrorResult
> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      code: "unauthenticated",
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { data: orgRow, error: orgError } = await supabase
    .from("organizations")
    .select("id, status")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (orgError) {
    return {
      ok: false,
      code: "database_error",
      error:
        "Unable to verify your organization workspace due to a database error. Please retry.",
    };
  }

  if (!orgRow) {
    return {
      ok: false,
      code: "missing_organization",
      error: "Complete your organization setup before managing events.",
    };
  }

  if (orgRow.status !== "active") {
    return {
      ok: false,
      code: "organization_restricted",
      error: `Your organization account is currently ${orgRow.status}. Event changes are not permitted.`,
    };
  }

  return {
    ok: true,
    ctx: {
      supabase,
      userId: user.id,
      organizationId: orgRow.id,
    },
  };
}

function extractFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

function buildRandomSlugSuffix(): string {
  return randomBytes(2).toString("hex");
}

/**
 * Creates a new draft event for the authenticated active organization.
 * Generates a globally unique slug and retries safely on slug collision.
 */
export async function createEventAction(
  input: EventServerPayload
): Promise<CreateEventResult> {
  const parsedResult = eventServerPayloadSchema.safeParse(input);
  if (!parsedResult.success) {
    return {
      ok: false,
      code: "validation_error",
      error: "Please correct the highlighted event details and try again.",
      fieldErrors: extractFieldErrors(parsedResult.error),
    };
  }

  const authResult = await requireActiveOrganizationContext();
  if (!authResult.ok) {
    return authResult;
  }

  const { supabase, organizationId } = authResult.ctx;
  const data = parsedResult.data;

  const baseSlug = generateBaseEventSlug(data.name);
  const venueName =
    data.eventMode === "offline" ? data.venueName?.trim() || null : null;
  const venueAddress =
    data.eventMode === "offline" ? data.venueAddress?.trim() || null : null;
  const organizerPhone = data.organizerPhone?.trim() || null;
  const description = data.description?.trim() || null;
  const onlineMeetingUrl =
    data.eventMode === "online" ? data.onlineMeetingUrl?.trim() || null : null;
  const promoVideoUrl = data.promoVideoUrl?.trim() || null;

  let omitBonusColumns = false;
  let bonusFieldsWarning: string | undefined;

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidateSlug =
      attempt === 0 ? baseSlug : `${baseSlug}-${buildRandomSlugSuffix()}`;

    const coreInsertPayload = {
      organization_id: organizationId,
      name: data.name.trim(),
      slug: candidateSlug,
      description,
      category: data.category.trim(),
      start_at: data.startAt,
      end_at: data.endAt,
      timezone: data.timezone.trim(),
      event_mode: data.eventMode,
      venue_name: venueName,
      venue_address: venueAddress,
      organizer_name: data.organizerName.trim(),
      organizer_email: data.organizerEmail.trim(),
      organizer_phone: organizerPhone,
      banner_path: null,
      logo_path: null,
      max_capacity: data.maxCapacity,
      registration_start_at: null,
      registration_end_at: null,
      status: "draft",
      registration_open: false,
    };

    const insertPayload = omitBonusColumns
      ? coreInsertPayload
      : {
          ...coreInsertPayload,
          online_meeting_url: onlineMeetingUrl,
          promo_video_url: promoVideoUrl,
        };

    const { data: inserted, error: insertError } = await supabase
      .from("events")
      .insert(insertPayload)
      .select("id, slug")
      .single();

    if (insertError && !omitBonusColumns && isMissingColumnError(insertError)) {
      omitBonusColumns = true;
      if (onlineMeetingUrl || promoVideoUrl) {
        bonusFieldsWarning =
          "Draft event created, but online meeting URL / promo video URL require applying migration 20261211000800 in Supabase.";
      }
      attempt -= 1;
      continue;
    }

    if (!insertError && inserted) {
      revalidatePath("/dashboard");
      revalidatePath("/dashboard/events");
      return {
        ok: true,
        eventId: inserted.id,
        slug: inserted.slug,
        bonusFieldsWarning,
      };
    }

    // Retry only if the unique constraint on slug triggered.
    if (
      insertError?.code === "23505" &&
      insertError.message.toLowerCase().includes("slug")
    ) {
      continue;
    }

    return {
      ok: false,
      code: "database_error",
      error: "We could not create your draft event right now. Please try again.",
    };
  }

  return {
    ok: false,
    code: "slug_conflict",
    error:
      "We could not generate a unique URL identifier for this event name. Try adjusting the event name slightly.",
  };
}

const updateEventMediaSchema = z.object({
  eventId: uuidSchema,
  bannerPath: z.string().trim().nullable().optional(),
  logoPath: z.string().trim().nullable().optional(),
  galleryPaths: z
    .array(z.string().trim().min(1))
    .max(MAX_EVENT_GALLERY_IMAGES)
    .optional(),
});

/**
 * Updates `banner_path`, `logo_path`, and/or `gallery_paths` on an event owned
 * by the authenticated active organization after verifying Storage path ownership.
 */
export async function updateEventMediaPathAction(input: {
  eventId: string;
  bannerPath?: string | null;
  logoPath?: string | null;
  galleryPaths?: string[];
}): Promise<SimpleEventActionResult> {
  const parsed = updateEventMediaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation_error",
      error: "Invalid event media update payload.",
    };
  }

  const authResult = await requireActiveOrganizationContext();
  if (!authResult.ok) {
    return authResult;
  }

  const { supabase, organizationId } = authResult.ctx;
  const { eventId, bannerPath, logoPath, galleryPaths } = parsed.data;

  const { data: existingEvent, error: lookupError } = await supabase
    .from("events")
    .select("id")
    .eq("id", eventId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (lookupError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to verify event ownership for media update.",
    };
  }

  if (!existingEvent) {
    return {
      ok: false,
      code: "not_found",
      error: "Event not found for your active organization.",
    };
  }

  const updatePatch: {
    banner_path?: string | null;
    logo_path?: string | null;
    gallery_paths?: string[];
  } = {};

  if (bannerPath !== undefined) {
    if (
      bannerPath !== null &&
      !isValidEventMediaPathForOwner(bannerPath, organizationId, eventId)
    ) {
      return {
        ok: false,
        code: "invalid_media_path",
        error: "Invalid event banner path for this organization.",
      };
    }
    updatePatch.banner_path = bannerPath;
  }

  if (logoPath !== undefined) {
    if (
      logoPath !== null &&
      !isValidEventMediaPathForOwner(logoPath, organizationId, eventId)
    ) {
      return {
        ok: false,
        code: "invalid_media_path",
        error: "Invalid event logo path for this organization.",
      };
    }
    updatePatch.logo_path = logoPath;
  }

  if (galleryPaths !== undefined) {
    const cleanGalleryPaths = normalizeStringArray(galleryPaths);
    if (
      cleanGalleryPaths.some(
        (path) => !isValidEventMediaPathForOwner(path, organizationId, eventId)
      )
    ) {
      return {
        ok: false,
        code: "invalid_media_path",
        error: "One or more gallery image paths do not belong to this event.",
      };
    }
    updatePatch.gallery_paths = cleanGalleryPaths;
  }

  if (Object.keys(updatePatch).length === 0) {
    return { ok: true };
  }

  let { error: updateError } = await supabase
    .from("events")
    .update(updatePatch)
    .eq("id", eventId)
    .eq("organization_id", organizationId);

  if (
    updateError &&
    updatePatch.gallery_paths !== undefined &&
    isMissingColumnError(updateError)
  ) {
    if (updatePatch.gallery_paths.length > 0) {
      return {
        ok: false,
        code: "schema_upgrade_required",
        error:
          "Event gallery columns require applying migration 20261211000800 in Supabase before gallery images can be linked.",
      };
    }
    const { gallery_paths: _ignored, ...legacyPatch } = updatePatch;
    void _ignored;
    if (Object.keys(legacyPatch).length === 0) {
      return { ok: true };
    }
    const retryRes = await supabase
      .from("events")
      .update(legacyPatch)
      .eq("id", eventId)
      .eq("organization_id", organizationId);
    updateError = retryRes.error;
  }

  if (updateError) {
    return {
      ok: false,
      code: "database_error",
      error:
        "Uploaded event media could not be linked to your event record. Please retry.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/participants");
  revalidatePath(`/dashboard/events/${eventId}/participants`);
  revalidatePath(`/dashboard/events/${eventId}/edit`);

  return { ok: true };
}

/**
 * Updates editable fields on an existing event owned by the active
 * organization, preserving `slug`, `status`, `registration_open`, and
 * enforcing `max_capacity >= non-cancelled registrations`.
 */
export async function updateEventAction(
  input: EventServerPayload & { eventId: string }
): Promise<UpdateEventResult> {
  const idCheck = uuidSchema.safeParse(input.eventId);
  if (!idCheck.success) {
    return {
      ok: false,
      code: "validation_error",
      error: "Invalid event identifier.",
    };
  }

  const parsedResult = eventServerPayloadSchema.safeParse(input);
  if (!parsedResult.success) {
    return {
      ok: false,
      code: "validation_error",
      error: "Please correct the highlighted event details and try again.",
      fieldErrors: extractFieldErrors(parsedResult.error),
    };
  }

  const authResult = await requireActiveOrganizationContext();
  if (!authResult.ok) {
    return authResult;
  }

  const { supabase, organizationId } = authResult.ctx;
  const eventId = idCheck.data;
  const data = parsedResult.data;

  const { data: existingEvent, error: lookupError } = await supabase
    .from("events")
    .select("id")
    .eq("id", eventId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (lookupError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to load this event for editing. Please retry.",
    };
  }

  if (!existingEvent) {
    return {
      ok: false,
      code: "not_found",
      error: "Event not found for your organization.",
    };
  }

  const [regCountRes, activeTicketsRes] = await Promise.all([
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .neq("status", "cancelled"),
    supabase
      .from("ticket_categories")
      .select("quantity")
      .eq("event_id", eventId)
      .eq("is_active", true),
  ]);

  if (regCountRes.error || activeTicketsRes.error) {
    return {
      ok: false,
      code: "database_error",
      error:
        "Unable to verify current event registration or ticket allocation counts before saving capacity.",
    };
  }

  const minRequiredCapacity = regCountRes.count ?? 0;
  if (data.maxCapacity < minRequiredCapacity) {
    return {
      ok: false,
      code: "capacity_below_registrations",
      error: `Maximum capacity cannot be lower than the ${minRequiredCapacity.toLocaleString()} non-cancelled registration(s) already recorded.`,
      fieldErrors: {
        maxCapacity: `Must be at least ${minRequiredCapacity.toLocaleString()} to cover active registrations.`,
      },
    };
  }

  const allocatedActiveTickets = (activeTicketsRes.data ?? []).reduce(
    (sum, cat) => sum + (typeof cat.quantity === "number" ? cat.quantity : 0),
    0
  );
  if (data.maxCapacity < allocatedActiveTickets) {
    return {
      ok: false,
      code: "capacity_below_ticket_allocations",
      error: `Maximum capacity (${data.maxCapacity.toLocaleString()}) cannot be lower than the ${allocatedActiveTickets.toLocaleString()} seat(s) currently allocated across active ticket categories. Adjust ticket category quantities first in Ticket Categories.`,
      fieldErrors: {
        maxCapacity: `Must be at least ${allocatedActiveTickets.toLocaleString()} to match active ticket allocations.`,
      },
    };
  }

  const coreUpdatePayload: Record<string, unknown> = {
    name: data.name.trim(),
    description: data.description?.trim() || null,
    category: data.category.trim(),
    start_at: data.startAt,
    end_at: data.endAt,
    timezone: data.timezone.trim(),
    event_mode: data.eventMode,
    venue_name:
      data.eventMode === "offline" ? data.venueName?.trim() || null : null,
    venue_address:
      data.eventMode === "offline" ? data.venueAddress?.trim() || null : null,
    organizer_name: data.organizerName.trim(),
    organizer_email: data.organizerEmail.trim(),
    organizer_phone: data.organizerPhone?.trim() || null,
    max_capacity: data.maxCapacity,
  };

  if (data.bannerPath !== undefined) {
    if (
      data.bannerPath !== null &&
      !isValidEventMediaPathForOwner(data.bannerPath, organizationId, eventId)
    ) {
      return {
        ok: false,
        code: "invalid_media_path",
        error: "Invalid event banner path for this organization.",
      };
    }
    coreUpdatePayload.banner_path = data.bannerPath;
  }

  if (data.logoPath !== undefined) {
    if (
      data.logoPath !== null &&
      !isValidEventMediaPathForOwner(data.logoPath, organizationId, eventId)
    ) {
      return {
        ok: false,
        code: "invalid_media_path",
        error: "Invalid event logo path for this organization.",
      };
    }
    coreUpdatePayload.logo_path = data.logoPath;
  }

  const nextOnlineMeetingUrl =
    data.eventMode === "online" ? data.onlineMeetingUrl?.trim() || null : null;
  const nextPromoVideoUrl = data.promoVideoUrl?.trim() || null;
  const cleanGalleryPaths =
    data.galleryPaths !== undefined
      ? normalizeStringArray(data.galleryPaths)
      : undefined;

  if (
    cleanGalleryPaths &&
    cleanGalleryPaths.some(
      (path) => !isValidEventMediaPathForOwner(path, organizationId, eventId)
    )
  ) {
    return {
      ok: false,
      code: "invalid_media_path",
      error: "One or more gallery image paths do not belong to this event.",
    };
  }

  const fullUpdatePayload: Record<string, unknown> = {
    ...coreUpdatePayload,
    online_meeting_url: nextOnlineMeetingUrl,
    promo_video_url: nextPromoVideoUrl,
  };
  if (cleanGalleryPaths !== undefined) {
    fullUpdatePayload.gallery_paths = cleanGalleryPaths;
  }

  let { error: updateError } = await supabase
    .from("events")
    .update(fullUpdatePayload)
    .eq("id", eventId)
    .eq("organization_id", organizationId);

  if (updateError && isMissingColumnError(updateError)) {
    const requestedBonusValues =
      Boolean(nextOnlineMeetingUrl) ||
      Boolean(nextPromoVideoUrl) ||
      Boolean(cleanGalleryPaths && cleanGalleryPaths.length > 0);
    if (requestedBonusValues) {
      return {
        ok: false,
        code: "schema_upgrade_required",
        error:
          "Online meeting links, promo video URLs, and gallery images require applying migration 20261211000800 in Supabase first.",
      };
    }
    const legacyRes = await supabase
      .from("events")
      .update(coreUpdatePayload)
      .eq("id", eventId)
      .eq("organization_id", organizationId);
    updateError = legacyRes.error;
  }

  if (updateError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to save your event changes right now. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/participants");
  revalidatePath(`/dashboard/events/${eventId}/participants`);
  revalidatePath(`/dashboard/events/${eventId}/edit`);

  return { ok: true, eventId };
}

/**
 * Cancels an event owned by the active organization while preserving all
 * historical registrations and records.
 */
export async function cancelEventAction(
  eventId: string
): Promise<SimpleEventActionResult> {
  const idCheck = uuidSchema.safeParse(eventId);
  if (!idCheck.success) {
    return {
      ok: false,
      code: "validation_error",
      error: "Invalid event identifier.",
    };
  }

  const authResult = await requireActiveOrganizationContext();
  if (!authResult.ok) {
    return authResult;
  }

  const { supabase, organizationId } = authResult.ctx;

  const { data: updatedRows, error: updateError } = await supabase
    .from("events")
    .update({
      status: "cancelled",
      registration_open: false,
    })
    .eq("id", idCheck.data)
    .eq("organization_id", organizationId)
    .select("id, slug");

  if (updateError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to cancel this event right now. Please try again.",
    };
  }

  if (!updatedRows || updatedRows.length === 0) {
    return {
      ok: false,
      code: "not_found",
      error: "Event not found for your organization.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/participants");
  revalidatePath(`/dashboard/events/${idCheck.data}/edit`);
  revalidatePath(`/dashboard/events/${idCheck.data}/publish`);
  revalidatePath(`/dashboard/events/${idCheck.data}/participants`);
  if (updatedRows[0]?.slug) {
    revalidatePath(`/event/${updatedRows[0].slug}`);
  }

  return { ok: true };
}

/**
 * Permanently deletes a draft event only when zero historical registration
 * rows exist (including cancelled). Uses a staged workflow:
 * 1. Authenticate and verify active organization ownership.
 * 2. Restrict permanent deletion to `draft` events.
 * 3. Check and recheck registration history before destructive steps.
 * 4. Clear `banner_path` / `logo_path` on the event row while it still exists
 *    so no broken references remain if Storage cleanup fails.
 * 5. Remove Storage objects via the strictly event-scoped cleanup helper
 *    while the event row still exists for Storage RLS verification.
 * 6. Delete the draft event row only after Storage cleanup succeeds.
 */
export async function deleteEventAction(
  eventId: string
): Promise<SimpleEventActionResult> {
  const idCheck = uuidSchema.safeParse(eventId);
  if (!idCheck.success) {
    return {
      ok: false,
      code: "validation_error",
      error: "Invalid event identifier.",
    };
  }

  const authResult = await requireActiveOrganizationContext();
  if (!authResult.ok) {
    return authResult;
  }

  const { supabase, organizationId } = authResult.ctx;

  const { data: existingEvent, error: lookupError } = await supabase
    .from("events")
    .select("id, status, banner_path, logo_path")
    .eq("id", idCheck.data)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (lookupError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to verify event details before deletion. Please retry.",
    };
  }

  if (!existingEvent) {
    return {
      ok: false,
      code: "not_found",
      error: "Event not found for your organization.",
    };
  }

  if (existingEvent.status !== "draft") {
    return {
      ok: false,
      code: "non_draft_delete_blocked",
      error:
        "Only draft events with zero registrations can be permanently deleted. Use Cancel Event for published events, or keep cancelled events to preserve audit history.",
    };
  }

  const { count: registrationHistoryCount, error: regCheckError } =
    await supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", existingEvent.id);

  if (regCheckError) {
    return {
      ok: false,
      code: "database_error",
      error:
        "Unable to verify registration history before deleting this event. Please retry.",
    };
  }

  if ((registrationHistoryCount ?? 0) > 0) {
    return {
      ok: false,
      code: "has_registrations",
      error:
        "This event has registration history (including any cancelled registrations) and cannot be permanently deleted. Cancel the event instead to preserve participant records.",
    };
  }

  // Recheck registration history immediately before destructive steps.
  const { count: recheckCount, error: recheckError } = await supabase
    .from("registrations")
    .select("id", { count: "exact", head: true })
    .eq("event_id", existingEvent.id);

  if (recheckError) {
    return {
      ok: false,
      code: "database_error",
      error:
        "Unable to reconfirm registration history immediately before deletion. Please retry.",
    };
  }

  if ((recheckCount ?? 0) > 0) {
    return {
      ok: false,
      code: "has_registrations",
      error:
        "A registration was recorded for this event, so permanent deletion was stopped. Cancel the event instead to preserve participant records.",
    };
  }

  // Clear DB media references while the event row still exists so Storage RLS
  // continues to pass for object removal and no broken media references remain
  // if Storage cleanup fails.
  const mediaPaths = [existingEvent.banner_path, existingEvent.logo_path];
  const hasMediaReferences = mediaPaths.some((path) => path !== null);

  if (hasMediaReferences) {
    const { data: clearedRows, error: clearError } = await supabase
      .from("events")
      .update({
        banner_path: null,
        logo_path: null,
      })
      .eq("id", existingEvent.id)
      .eq("organization_id", organizationId)
      .eq("status", "draft")
      .select("id");

    if (clearError) {
      return {
        ok: false,
        code: "database_error",
        error:
          "Unable to clear event media references before Storage cleanup. The event and its media were preserved.",
      };
    }

    if (!clearedRows || clearedRows.length !== 1) {
      return {
        ok: false,
        code: "non_draft_delete_blocked",
        error:
          "This event is no longer an eligible draft for permanent deletion. Refresh and use Cancel Event if it is published.",
      };
    }
  }

  // Always clean the entire event media folder (`organizations/{orgId}/events/{eventId}`)
  // even when DB `banner_path`/`logo_path` were already cleared during a previous failed retry.
  const mediaCleanup = await removeAllEventMediaObjects(
    supabase,
    existingEvent.id
  );

  if (!mediaCleanup.ok) {
    return {
      ok: false,
      code: "storage_cleanup_failed",
      error:
        "Event media references were cleared, but Storage cleanup failed or may be incomplete. Some media files may still remain in Storage; the event record was preserved so you can retry deletion.",
    };
  }

  const { data: deletedRows, error: deleteError } = await supabase
    .from("events")
    .delete()
    .eq("id", existingEvent.id)
    .eq("organization_id", organizationId)
    .eq("status", "draft")
    .select("id");

  if (deleteError) {
    return {
      ok: false,
      code: "media_removed_delete_failed",
      error:
        deleteError.code === "23503"
          ? "The event was not deleted because a registration record prevented removal (foreign-key restriction). Its banner/logo files were removed from Storage, and the event record remains. You can cancel the event instead to preserve participant history."
          : "The event was not deleted due to a database error. Its banner/logo files were removed from Storage, and the event record remains. You can retry deletion or cancel the event.",
    };
  }

  if (!deletedRows || deletedRows.length !== 1) {
    return {
      ok: false,
      code: "media_removed_delete_failed",
      error:
        "The event was not deleted because its status changed or it was no longer eligible. Its banner/logo files were removed from Storage, and the event record remains. You can retry deletion or cancel the event.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/participants");
  revalidatePath(`/dashboard/events/${existingEvent.id}/participants`);

  return { ok: true };
}
