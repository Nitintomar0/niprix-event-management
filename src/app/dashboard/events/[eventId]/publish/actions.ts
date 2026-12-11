"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { normalizeRegistrationField } from "@/lib/registration-form/validation";
import {
  getEventCapacitySnapshot,
  isRegistrationWindowOpen,
} from "@/lib/tickets/capacity";
import { evaluateEventPublishReadiness } from "@/lib/publishing/readiness";
import {
  buildPublicEventPath,
  validateEventSlug,
} from "@/lib/publishing/slug";
import type { EventLifecycleStatus, TicketCategoryRecord } from "@/types/tickets";
import type { RegistrationFieldConfig } from "@/types/registration-form";

const uuidSchema = z.string().uuid("Invalid event identifier.");

export type PublishActionError = {
  ok: false;
  error: string;
  code?: string;
};

export type UpdateSlugResult =
  | { ok: true; slug: string; publicPath: string }
  | PublishActionError;

export type PublishLifecycleResult =
  | {
      ok: true;
      status: "published" | "draft";
      registrationOpen: boolean;
      slug: string;
      publicPath: string;
    }
  | PublishActionError;

interface VerifiedPublishContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  organizationId: string;
  eventRow: {
    id: string;
    organization_id: string;
    name: string;
    slug: string;
    description: string | null;
    category: string;
    start_at: string;
    end_at: string;
    timezone: string;
    event_mode: string;
    venue_name: string | null;
    venue_address: string | null;
    organizer_name: string;
    organizer_email: string;
    max_capacity: number;
    registration_start_at: string | null;
    registration_end_at: string | null;
    status: string;
    registration_open: boolean;
    banner_path: string | null;
    logo_path: string | null;
  };
}

async function requireVerifiedEventForPublish(
  eventId: string
): Promise<{ ok: true; ctx: VerifiedPublishContext } | PublishActionError> {
  const idCheck = uuidSchema.safeParse(eventId);
  if (!idCheck.success) {
    return {
      ok: false,
      code: "validation_error",
      error: "Invalid event identifier.",
    };
  }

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
      error: "Unable to verify your organization workspace right now.",
    };
  }

  if (!orgRow) {
    return {
      ok: false,
      code: "missing_organization",
      error: "Complete your organization profile before publishing events.",
    };
  }

  if (orgRow.status !== "active") {
    return {
      ok: false,
      code: "organization_restricted",
      error: `Your organization account is currently ${orgRow.status}. Publishing changes are disabled.`,
    };
  }

  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select(
      "id, organization_id, name, slug, description, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, organizer_name, organizer_email, max_capacity, registration_start_at, registration_end_at, status, registration_open, banner_path, logo_path"
    )
    .eq("id", idCheck.data)
    .eq("organization_id", orgRow.id)
    .maybeSingle();

  if (eventError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to verify event ownership right now.",
    };
  }

  if (!eventRow) {
    return {
      ok: false,
      code: "not_found",
      error: "Event not found for your organization.",
    };
  }

  return {
    ok: true,
    ctx: {
      supabase,
      organizationId: orgRow.id,
      eventRow,
    },
  };
}

async function loadEventReadinessDependencies(ctx: VerifiedPublishContext) {
  const { supabase, eventRow } = ctx;

  const [pageRes, formRes, categoriesRes, nonCancelledRes] = await Promise.all([
    supabase
      .from("event_pages")
      .select("id, template_key, heading, description, highlights, theme")
      .eq("event_id", eventRow.id)
      .maybeSingle(),
    supabase
      .from("registration_forms")
      .select("id, title, description, is_active")
      .eq("event_id", eventRow.id)
      .maybeSingle(),
    supabase
      .from("ticket_categories")
      .select(
        "id, event_id, name, description, quantity, sort_order, is_active, registration_start_at, registration_end_at"
      )
      .eq("event_id", eventRow.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventRow.id)
      .neq("status", "cancelled"),
  ]);

  if (
    pageRes.error ||
    formRes.error ||
    categoriesRes.error ||
    nonCancelledRes.error
  ) {
    return { ok: false as const, error: "Unable to verify event readiness data." };
  }

  const [sectionsRes, fieldsRes] = await Promise.all([
    pageRes.data
      ? supabase
          .from("event_sections")
          .select("id, section_type, title, sort_order, is_visible, content")
          .eq("event_page_id", pageRes.data.id)
          .order("sort_order", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    formRes.data
      ? supabase
          .from("registration_fields")
          .select(
            "id, field_key, label, field_type, is_required, options, validation_rules, sort_order, is_enabled"
          )
          .eq("registration_form_id", formRes.data.id)
          .order("sort_order", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (sectionsRes.error || fieldsRes.error) {
    return { ok: false as const, error: "Unable to verify event sections or form fields." };
  }

  const catRows = categoriesRes.data ?? [];
  const catActiveCounts = await Promise.all(
    catRows.map(async (cat) => {
      const res = await supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", eventRow.id)
        .eq("ticket_category_id", cat.id)
        .neq("status", "cancelled");
      return { id: cat.id, count: res.count, error: res.error };
    })
  );

  if (catActiveCounts.some((c) => Boolean(c.error) || c.count === null)) {
    return {
      ok: false as const,
      error: "Unable to verify ticket category registration counts.",
    };
  }

  const countMap = new Map(catActiveCounts.map((c) => [c.id, c.count ?? 0]));
  const categories: TicketCategoryRecord[] = catRows.map((row) => ({
    id: row.id,
    eventId: row.event_id,
    name: row.name,
    description: row.description ?? "",
    quantity: row.quantity,
    sortOrder: row.sort_order,
    isActive: Boolean(row.is_active),
    registrationStartAt: row.registration_start_at,
    registrationEndAt: row.registration_end_at,
    activeRegistrations: countMap.get(row.id) ?? 0,
    totalRegistrations: countMap.get(row.id) ?? 0,
  }));

  const normalizedFields: RegistrationFieldConfig[] = (fieldsRes.data ?? [])
    .map((row) => normalizeRegistrationField(row))
    .filter((f): f is RegistrationFieldConfig => f !== null);

  const nonCancelledRegistrations = nonCancelledRes.count ?? 0;

  const rawHighlights = Array.isArray(pageRes.data?.highlights)
    ? pageRes.data.highlights.filter(
        (h): h is string => typeof h === "string" && h.trim().length > 0
      )
    : [];

  return {
    ok: true as const,
    nonCancelledRegistrations,
    categories,
    form: formRes.data
      ? {
          id: formRes.data.id,
          title: formRes.data.title,
          description: formRes.data.description ?? "",
          isActive: Boolean(formRes.data.is_active),
          fields: normalizedFields,
        }
      : null,
    readiness: evaluateEventPublishReadiness({
      event: {
        id: eventRow.id,
        organizationId: ctx.organizationId,
        name: eventRow.name,
        slug: eventRow.slug,
        description: eventRow.description,
        category: eventRow.category,
        startAt: eventRow.start_at,
        endAt: eventRow.end_at,
        timezone: eventRow.timezone,
        eventMode: eventRow.event_mode as "online" | "offline",
        venueName: eventRow.venue_name,
        venueAddress: eventRow.venue_address,
        organizerName: eventRow.organizer_name,
        organizerEmail: eventRow.organizer_email,
        maxCapacity: eventRow.max_capacity,
        registrationStartAt: eventRow.registration_start_at,
        registrationEndAt: eventRow.registration_end_at,
        status: eventRow.status as EventLifecycleStatus,
        registrationOpen: Boolean(eventRow.registration_open),
        bannerPath: eventRow.banner_path,
        logoPath: eventRow.logo_path,
        nonCancelledRegistrations,
      },
      page: pageRes.data
        ? {
            id: pageRes.data.id,
            templateKey: pageRes.data.template_key,
            heading: pageRes.data.heading,
            description: pageRes.data.description ?? "",
            highlights: rawHighlights,
            theme: pageRes.data.theme,
            rawSections: sectionsRes.data ?? [],
          }
        : null,
      form: formRes.data
        ? {
            id: formRes.data.id,
            title: formRes.data.title,
            description: formRes.data.description ?? "",
            isActive: Boolean(formRes.data.is_active),
            fields: normalizedFields,
          }
        : null,
      categories,
    }),
  };
}

function revalidateEventRoutes(eventId: string, slugs: string[]) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/participants");
  revalidatePath(`/dashboard/events/${eventId}/edit`);
  revalidatePath(`/dashboard/events/${eventId}/page-builder`);
  revalidatePath(`/dashboard/events/${eventId}/form-builder`);
  revalidatePath(`/dashboard/events/${eventId}/tickets`);
  revalidatePath(`/dashboard/events/${eventId}/publish`);
  revalidatePath(`/dashboard/events/${eventId}/participants`);
  for (const slug of slugs) {
    if (slug) {
      revalidatePath(`/event/${slug}`);
    }
  }
}

/**
 * Updates the public URL slug explicitly requested by the organizer while
 * preventing format violations, reserved words, and duplicate slug collisions.
 */
export async function updateEventSlugAction(input: {
  eventId: string;
  slug: string;
}): Promise<UpdateSlugResult> {
  const slugCheck = validateEventSlug(input.slug);
  if (!slugCheck.ok) {
    return {
      ok: false,
      code: "validation_error",
      error: slugCheck.error,
    };
  }

  const verified = await requireVerifiedEventForPublish(input.eventId);
  if (!verified.ok) {
    return verified;
  }

  const { supabase, organizationId, eventRow } = verified.ctx;

  if (eventRow.status === "cancelled") {
    return {
      ok: false,
      code: "event_cancelled",
      error: "Slug cannot be changed for a cancelled event.",
    };
  }

  const previousSlug = eventRow.slug;
  const nextSlug = slugCheck.slug;

  if (nextSlug === previousSlug) {
    return {
      ok: true,
      slug: nextSlug,
      publicPath: buildPublicEventPath(nextSlug),
    };
  }

  const { data: updated, error: updateError } = await supabase
    .from("events")
    .update({ slug: nextSlug })
    .eq("id", eventRow.id)
    .eq("organization_id", organizationId)
    .select("slug")
    .maybeSingle();

  if (updateError) {
    if (updateError.code === "23505") {
      return {
        ok: false,
        code: "slug_conflict",
        error: `The URL slug "${nextSlug}" is already taken by another event. Please choose a different URL slug.`,
      };
    }
    return {
      ok: false,
      code: "database_error",
      error: "Unable to update event URL slug right now.",
    };
  }

  if (!updated) {
    return {
      ok: false,
      code: "not_found",
      error: "Event not found for your organization.",
    };
  }

  revalidateEventRoutes(eventRow.id, [previousSlug, updated.slug]);

  return {
    ok: true,
    slug: updated.slug,
    publicPath: buildPublicEventPath(updated.slug),
  };
}

/**
 * Publishes an eligible draft event after running full server-side readiness
 * validation across Event, Landing Page, Registration Form, and Ticket Categories.
 * Does not silently alter `registration_open`.
 */
export async function publishEventAction(
  eventId: string
): Promise<PublishLifecycleResult> {
  const verified = await requireVerifiedEventForPublish(eventId);
  if (!verified.ok) {
    return verified;
  }

  const { supabase, organizationId, eventRow } = verified.ctx;

  if (eventRow.status === "cancelled") {
    return {
      ok: false,
      code: "event_cancelled",
      error: "Cancelled events cannot be republished.",
    };
  }

  const slugCheck = validateEventSlug(eventRow.slug);
  if (!slugCheck.ok) {
    return {
      ok: false,
      code: "invalid_slug",
      error: slugCheck.error,
    };
  }

  const deps = await loadEventReadinessDependencies(verified.ctx);
  if (!deps.ok) {
    return {
      ok: false,
      code: "database_error",
      error: deps.error,
    };
  }

  if (!deps.readiness.canPublish) {
    const firstBlocking = deps.readiness.items.find(
      (i) => i.status === "action_required"
    );
    return {
      ok: false,
      code: "readiness_failed",
      error:
        firstBlocking?.message ??
        "Resolve all required checklist items before publishing.",
    };
  }

  const { data: updated, error: updateError } = await supabase
    .from("events")
    .update({ status: "published" })
    .eq("id", eventRow.id)
    .eq("organization_id", organizationId)
    .neq("status", "cancelled")
    .select("status, registration_open, slug")
    .maybeSingle();

  if (updateError || !updated) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to publish event right now. Please try again.",
    };
  }

  revalidateEventRoutes(eventRow.id, [updated.slug]);

  return {
    ok: true,
    status: "published",
    registrationOpen: Boolean(updated.registration_open),
    slug: updated.slug,
    publicPath: buildPublicEventPath(updated.slug),
  };
}

/**
 * Unpublishes a published event safely back to `draft` without deleting any
 * sections, fields, ticket categories, media, or historical registrations.
 */
export async function unpublishEventAction(
  eventId: string
): Promise<PublishLifecycleResult> {
  const verified = await requireVerifiedEventForPublish(eventId);
  if (!verified.ok) {
    return verified;
  }

  const { supabase, organizationId, eventRow } = verified.ctx;

  if (eventRow.status === "cancelled") {
    return {
      ok: false,
      code: "event_cancelled",
      error: "Cancelled events cannot be moved back to draft status.",
    };
  }

  const { data: updated, error: updateError } = await supabase
    .from("events")
    .update({ status: "draft" })
    .eq("id", eventRow.id)
    .eq("organization_id", organizationId)
    .neq("status", "cancelled")
    .select("status, registration_open, slug")
    .maybeSingle();

  if (updateError || !updated) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to unpublish event right now. Please try again.",
    };
  }

  revalidateEventRoutes(eventRow.id, [updated.slug]);

  return {
    ok: true,
    status: "draft",
    registrationOpen: Boolean(updated.registration_open),
    slug: updated.slug,
    publicPath: buildPublicEventPath(updated.slug),
  };
}

/**
 * Independently opens or closes attendee registrations (`events.registration_open`)
 * without mutating `events.status`. Opening requires published status, an
 * unexpired registration window, remaining capacity, an active ticket tier with
 * remaining seats, and an active registration form with enabled fields.
 */
export async function toggleEventRegistrationAction(input: {
  eventId: string;
  registrationOpen: boolean;
}): Promise<PublishLifecycleResult> {
  const verified = await requireVerifiedEventForPublish(input.eventId);
  if (!verified.ok) {
    return verified;
  }

  const { supabase, organizationId, eventRow } = verified.ctx;

  if (eventRow.status === "cancelled") {
    return {
      ok: false,
      code: "event_cancelled",
      error: "Registrations cannot be modified for a cancelled event.",
    };
  }

  if (input.registrationOpen) {
    if (eventRow.status !== "published") {
      return {
        ok: false,
        code: "not_published",
        error: "Publish the event before opening public registrations.",
      };
    }

    const deps = await loadEventReadinessDependencies(verified.ctx);
    if (!deps.ok) {
      return {
        ok: false,
        code: "database_error",
        error: deps.error,
      };
    }

    const now = new Date();
    const snapshot = getEventCapacitySnapshot(
      {
        id: eventRow.id,
        status: "published",
        registrationOpen: true,
        timezone: eventRow.timezone,
        registrationStartAt: eventRow.registration_start_at,
        registrationEndAt: eventRow.registration_end_at,
        maxCapacity: eventRow.max_capacity,
        nonCancelledRegistrations: deps.nonCancelledRegistrations,
      },
      deps.categories,
      now
    );

    if (snapshot.windowStatus === "closed") {
      return {
        ok: false,
        code: "window_closed",
        error:
          "Cannot open registrations because the event registration window has ended. Extend or clear Registration Ends At in Ticket Settings first.",
      };
    }

    if (snapshot.remainingCapacity <= 0) {
      return {
        ok: false,
        code: "sold_out",
        error:
          "Cannot open registrations because the event has reached its maximum capacity.",
      };
    }

    const hasOpenOrScheduledActiveCategory = deps.categories.some((cat) => {
      if (!cat.isActive) return false;
      if (cat.quantity - cat.activeRegistrations <= 0) return false;
      const catWindow = isRegistrationWindowOpen({
        registrationStartAt:
          cat.registrationStartAt ?? eventRow.registration_start_at,
        registrationEndAt: cat.registrationEndAt ?? eventRow.registration_end_at,
        now,
      });
      return catWindow.status !== "closed";
    });

    if (!hasOpenOrScheduledActiveCategory) {
      return {
        ok: false,
        code: "no_available_tickets",
        error:
          "At least one active ticket category with remaining seats and an unclosed window is required to open registrations.",
      };
    }

    const enabledFormFields =
      deps.form?.fields.filter((f) => f.isEnabled) ?? [];
    if (!deps.form || !deps.form.isActive || enabledFormFields.length === 0) {
      return {
        ok: false,
        code: "invalid_form",
        error:
          "An active registration form with at least one enabled field is required before opening registrations.",
      };
    }
  }

  const { data: updated, error: updateError } = await supabase
    .from("events")
    .update({ registration_open: Boolean(input.registrationOpen) })
    .eq("id", eventRow.id)
    .eq("organization_id", organizationId)
    .neq("status", "cancelled")
    .select("status, registration_open, slug")
    .maybeSingle();

  if (updateError || !updated) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to update registration availability right now.",
    };
  }

  revalidateEventRoutes(eventRow.id, [updated.slug]);

  return {
    ok: true,
    status: updated.status as "published" | "draft",
    registrationOpen: Boolean(updated.registration_open),
    slug: updated.slug,
    publicPath: buildPublicEventPath(updated.slug),
  };
}
