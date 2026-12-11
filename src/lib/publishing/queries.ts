import { createClient } from "@/lib/supabase/server";
import { normalizeRegistrationField } from "@/lib/registration-form/validation";
import {
  getEventCapacitySnapshot,
  getTicketCategoryAvailability,
} from "@/lib/tickets/capacity";
import { evaluateEventPublishReadiness } from "@/lib/publishing/readiness";
import {
  buildPublicEventPath,
  getConfiguredSiteOrigin,
} from "@/lib/publishing/slug";
import type { EventLifecycleStatus, TicketCategoryRecord } from "@/types/tickets";
import type { RegistrationFieldConfig } from "@/types/registration-form";
import type { PublishWorkspaceData } from "@/types/publishing";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PublishWorkspaceLoadResult =
  | {
      ok: true;
      data: PublishWorkspaceData;
    }
  | {
      ok: false;
      kind:
        | "unauthenticated"
        | "missing_organization"
        | "restricted"
        | "not_found"
        | "database_error";
      accountEmail?: string;
      organizationName?: string;
      organizationStatus?: "inactive" | "suspended";
    };

/**
 * Loads the complete authoritative publishing readiness, slug, registration
 * state, and capacity summary for an organizer's own active-org event.
 */
export async function getEventPublishWorkspaceData(
  eventId: string
): Promise<PublishWorkspaceLoadResult> {
  if (!UUID_REGEX.test(eventId)) {
    return { ok: false, kind: "not_found" };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, kind: "unauthenticated" };
  }

  const { data: orgRow, error: orgError } = await supabase
    .from("organizations")
    .select("id, organization_name, status")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (orgError) {
    return { ok: false, kind: "database_error" };
  }

  if (!orgRow) {
    return { ok: false, kind: "missing_organization" };
  }

  if (orgRow.status !== "active") {
    return {
      ok: false,
      kind: "restricted",
      accountEmail: user.email ?? "",
      organizationName: orgRow.organization_name,
      organizationStatus: orgRow.status as "inactive" | "suspended",
    };
  }

  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select(
      "id, organization_id, name, slug, description, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, organizer_name, organizer_email, max_capacity, registration_start_at, registration_end_at, status, registration_open, banner_path, logo_path"
    )
    .eq("id", eventId)
    .eq("organization_id", orgRow.id)
    .maybeSingle();

  if (eventError) {
    return { ok: false, kind: "database_error" };
  }

  if (!eventRow) {
    return { ok: false, kind: "not_found" };
  }

  const [pageRes, formRes, categoriesRes, nonCancelledRes, totalRegRes] =
    await Promise.all([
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
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", eventRow.id)
        .neq("status", "cancelled"),
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", eventRow.id),
    ]);

  if (
    pageRes.error ||
    formRes.error ||
    categoriesRes.error ||
    nonCancelledRes.error ||
    totalRegRes.error
  ) {
    return { ok: false, kind: "database_error" };
  }

  // Fetch child sections and form fields in parallel if parent records exist
  const [sectionsRes, fieldsRes] = await Promise.all([
    pageRes.data
      ? supabase
          .from("event_sections")
          .select("id, section_type, title, sort_order, is_visible, content")
          .eq("event_page_id", pageRes.data.id)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    formRes.data
      ? supabase
          .from("registration_fields")
          .select(
            "id, field_key, label, field_type, is_required, options, validation_rules, sort_order, is_enabled"
          )
          .eq("registration_form_id", formRes.data.id)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (sectionsRes.error || fieldsRes.error) {
    return { ok: false, kind: "database_error" };
  }

  const categoryRows = categoriesRes.data ?? [];
  const categoryCountPairs = await Promise.all(
    categoryRows.map(async (cat) => {
      const [activeRes, totalRes] = await Promise.all([
        supabase
          .from("registrations")
          .select("id", { count: "exact", head: true })
          .eq("event_id", eventRow.id)
          .eq("ticket_category_id", cat.id)
          .neq("status", "cancelled"),
        supabase
          .from("registrations")
          .select("id", { count: "exact", head: true })
          .eq("event_id", eventRow.id)
          .eq("ticket_category_id", cat.id),
      ]);
      return {
        id: cat.id,
        activeCount: activeRes.count,
        totalCount: totalRes.count,
        error: activeRes.error || totalRes.error,
      };
    })
  );

  if (
    categoryCountPairs.some(
      (item) =>
        Boolean(item.error) ||
        item.activeCount === null ||
        item.totalCount === null
    )
  ) {
    return { ok: false, kind: "database_error" };
  }

  const countMap = new Map(categoryCountPairs.map((c) => [c.id, c]));
  const categories: TicketCategoryRecord[] = categoryRows.map((row) => {
    const counts = countMap.get(row.id);
    return {
      id: row.id,
      eventId: row.event_id,
      name: row.name,
      description: row.description ?? "",
      quantity: row.quantity,
      sortOrder: row.sort_order,
      isActive: Boolean(row.is_active),
      registrationStartAt: row.registration_start_at,
      registrationEndAt: row.registration_end_at,
      activeRegistrations: counts?.activeCount ?? 0,
      totalRegistrations: counts?.totalCount ?? 0,
    };
  });

  const normalizedFields: RegistrationFieldConfig[] = (fieldsRes.data ?? [])
    .map((row) => normalizeRegistrationField(row))
    .filter((f): f is RegistrationFieldConfig => f !== null);

  const nonCancelledRegistrations = nonCancelledRes.count ?? 0;
  const totalRegistrations = totalRegRes.count ?? 0;
  const now = new Date();

  const rawHighlights = Array.isArray(pageRes.data?.highlights)
    ? pageRes.data.highlights.filter(
        (h): h is string => typeof h === "string" && h.trim().length > 0
      )
    : [];

  const readiness = evaluateEventPublishReadiness({
    event: {
      id: eventRow.id,
      organizationId: orgRow.id,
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
    now,
  });

  const capacitySnapshot = getEventCapacitySnapshot(
    {
      id: eventRow.id,
      status: eventRow.status as EventLifecycleStatus,
      registrationOpen: Boolean(eventRow.registration_open),
      timezone: eventRow.timezone,
      registrationStartAt: eventRow.registration_start_at,
      registrationEndAt: eventRow.registration_end_at,
      maxCapacity: eventRow.max_capacity,
      nonCancelledRegistrations,
    },
    categories,
    now
  );

  const ticketAvailability = categories
    .filter((cat) => cat.isActive)
    .map((cat) =>
      getTicketCategoryAvailability(cat, capacitySnapshot, {
        requirePublishedAndOpen: false,
        now,
      })
    );

  const visibleSectionCount = (sectionsRes.data ?? []).filter(
    (s) => Boolean(s.is_visible)
  ).length;

  return {
    ok: true,
    data: {
      event: {
        id: eventRow.id,
        organizationId: orgRow.id,
        organizationName: orgRow.organization_name,
        name: eventRow.name,
        slug: eventRow.slug,
        category: eventRow.category,
        status: eventRow.status as EventLifecycleStatus,
        registrationOpen: Boolean(eventRow.registration_open),
        startAt: eventRow.start_at,
        endAt: eventRow.end_at,
        timezone: eventRow.timezone,
        eventMode: eventRow.event_mode as "online" | "offline",
        venueName: eventRow.venue_name,
        maxCapacity: eventRow.max_capacity,
        registrationStartAt: eventRow.registration_start_at,
        registrationEndAt: eventRow.registration_end_at,
        nonCancelledRegistrations,
        totalRegistrations,
      },
      capacitySnapshot,
      ticketAvailability,
      readiness,
      siteOrigin: getConfiguredSiteOrigin(),
      publicPath: buildPublicEventPath(eventRow.slug),
      activeFormEnabledFieldCount: normalizedFields.filter((f) => f.isEnabled)
        .length,
      visibleSectionCount,
    },
  };
}
