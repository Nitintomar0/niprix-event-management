import { createPublicClient } from "@/lib/supabase/public";
import { isMissingColumnError } from "@/lib/supabase/schema-compat";
import { getPublicMediaUrl } from "@/lib/supabase/storage";
import { normalizeStringArray } from "@/lib/events/media-links";
import {
  formatEventDateRange,
  pickEventCoverTheme,
} from "@/lib/events/formatting";
import {
  extractMediaPathsFromPageData,
  normalizeBuilderSection,
  normalizeBuilderTemplateKey,
  normalizeBuilderTheme,
} from "@/lib/page-builder/validation";
import { normalizeRegistrationField } from "@/lib/registration-form/validation";
import {
  getEventCapacitySnapshot,
  getTicketCategoryAvailability,
} from "@/lib/tickets/capacity";
import {
  buildPublicEventPath,
  getConfiguredSiteOrigin,
  validateEventSlug,
} from "@/lib/publishing/slug";
import {
  type BuilderEventContext,
  type BuilderSection,
} from "@/types/page-builder";
import type {
  RegistrationFieldConfig,
  RegistrationFormDefinition,
} from "@/types/registration-form";
import type {
  EventLifecycleStatus,
  TicketCategoryAvailability,
  TicketCategoryRecord,
} from "@/types/tickets";
import type {
  PublicEventData,
  PublicRegistrationGateStatus,
} from "@/types/publishing";

interface PublicTicketSummaryRpcRow {
  event_id: string;
  organization_name: string;
  organization_logo_path: string | null;
  event_non_cancelled_registrations: number | string;
  category_id: string | null;
  category_name: string | null;
  category_description: string | null;
  category_quantity: number | null;
  category_sort_order: number | null;
  category_registration_start_at: string | null;
  category_registration_end_at: string | null;
  category_active_registrations: number | string | null;
}

export type PublicEventLoadResult =
  | { ok: true; data: PublicEventData }
  | { ok: false; kind: "not_found" | "database_error" };

function isMissingRpcError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    Boolean(error.message?.includes("get_public_event_ticket_summary"))
  );
}

function formatShortTimestampInTimezone(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return date.toUTCString();
  }
}

export function derivePublicRegistrationGate(params: {
  registrationOpen: boolean;
  windowStatus: "not_started" | "open" | "closed";
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  timezone: string;
  eventRemainingCapacity: number;
  ticketAvailability: TicketCategoryAvailability[];
  hasUsableForm: boolean;
}): {
  status: PublicRegistrationGateStatus;
  canSelectTickets: boolean;
  headline: string;
  message: string;
} {
  const {
    registrationOpen,
    windowStatus,
    registrationStartAt,
    registrationEndAt,
    timezone,
    eventRemainingCapacity,
    ticketAvailability,
    hasUsableForm,
  } = params;

  if (!registrationOpen) {
    return {
      status: "registration_closed",
      canSelectTickets: false,
      headline: "Registration Closed",
      message:
        "The organizer has temporarily closed attendee registrations for this event.",
    };
  }

  if (windowStatus === "not_started") {
    const opensLabel = registrationStartAt
      ? formatShortTimestampInTimezone(registrationStartAt, timezone)
      : null;
    return {
      status: "not_started",
      canSelectTickets: false,
      headline: "Registration Not Started",
      message: opensLabel
        ? `Registrations will open on ${opensLabel} (${timezone}).`
        : "Registration for this event has not opened yet.",
    };
  }

  if (windowStatus === "closed") {
    const closedLabel = registrationEndAt
      ? formatShortTimestampInTimezone(registrationEndAt, timezone)
      : null;
    return {
      status: "closed",
      canSelectTickets: false,
      headline: "Registration Window Closed",
      message: closedLabel
        ? `The registration window closed on ${closedLabel} (${timezone}).`
        : "The registration window for this event has ended.",
    };
  }

  if (eventRemainingCapacity <= 0) {
    return {
      status: "sold_out",
      canSelectTickets: false,
      headline: "Event Sold Out",
      message:
        "All available seats for this event have been claimed.",
    };
  }

  if (ticketAvailability.length === 0) {
    return {
      status: "no_active_tickets",
      canSelectTickets: false,
      headline: "No Ticket Passes Available",
      message:
        "No active ticket categories are currently available for registration.",
    };
  }

  const anyOpenCategory = ticketAvailability.some((t) => t.status === "open");
  if (!anyOpenCategory) {
    const allSoldOut = ticketAvailability.every((t) => t.status === "sold_out");
    return {
      status: allSoldOut ? "sold_out" : "closed",
      canSelectTickets: false,
      headline: allSoldOut
        ? "All Ticket Passes Sold Out"
        : "No Ticket Passes Currently Open",
      message: allSoldOut
        ? "Every active ticket category for this event is currently at full capacity."
        : "No active ticket categories have an open registration window right now.",
    };
  }

  if (!hasUsableForm) {
    return {
      status: "form_unavailable",
      canSelectTickets: false,
      headline: "Registration Form Unavailable",
      message:
        "The organizer has not published an active registration form for this event yet.",
    };
  }

  return {
    status: "open",
    canSelectTickets: true,
    headline: "Registration Open",
    message:
      "Select an available free pass and review the required registration details below.",
  };
}

/**
 * Fetches a publicly accessible published event bundle using strictly the
 * sessionless anonymous Supabase client (zero PII, strict RLS adherence).
 */
export async function getPublicEventBySlug(
  rawSlug: string
): Promise<PublicEventLoadResult> {
  const slugCheck = validateEventSlug(rawSlug);
  if (!slugCheck.ok) {
    return { ok: false, kind: "not_found" };
  }

  const slug = slugCheck.slug;
  const supabase = createPublicClient();

  // Select strictly safe public event fields — never expose internal org secrets or PII
  let eventRow: {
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
    online_meeting_url?: string | null;
    promo_video_url?: string | null;
    gallery_paths?: string[] | null;
    organizer_name: string;
    banner_path: string | null;
    logo_path: string | null;
    max_capacity: number;
    registration_start_at: string | null;
    registration_end_at: string | null;
    status: string;
    registration_open: boolean;
  } | null = null;

  const fullEventRes = await supabase
    .from("events")
    .select(
      "id, organization_id, name, slug, description, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, online_meeting_url, promo_video_url, gallery_paths, organizer_name, banner_path, logo_path, max_capacity, registration_start_at, registration_end_at, status, registration_open"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  let eventError = fullEventRes.error;
  eventRow = fullEventRes.data;

  if (eventError && isMissingColumnError(eventError)) {
    const legacyEventRes = await supabase
      .from("events")
      .select(
        "id, organization_id, name, slug, description, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, organizer_name, banner_path, logo_path, max_capacity, registration_start_at, registration_end_at, status, registration_open"
      )
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();
    eventError = legacyEventRes.error;
    eventRow = legacyEventRes.data;
  }

  if (eventError) {
    return { ok: false, kind: "database_error" };
  }

  if (!eventRow || eventRow.status !== "published") {
    return { ok: false, kind: "not_found" };
  }

  const [pageRes, formRes, rpcRes] = await Promise.all([
    supabase
      .from("event_pages")
      .select("id, event_id, template_key, heading, description, highlights, theme")
      .eq("event_id", eventRow.id)
      .maybeSingle(),
    supabase
      .from("registration_forms")
      .select("id, event_id, title, description, is_active")
      .eq("event_id", eventRow.id)
      .maybeSingle(),
    supabase.rpc("get_public_event_ticket_summary", {
      target_slug: slug,
    }),
  ]);

  if (pageRes.error || formRes.error) {
    return { ok: false, kind: "database_error" };
  }

  if (!pageRes.data) {
    return { ok: false, kind: "not_found" };
  }

  let availabilityPendingMigration = false;
  let organizationName = eventRow.organizer_name;
  let organizationLogoPath: string | null = eventRow.logo_path;
  let eventNonCancelledRegistrations = 0;
  let categories: TicketCategoryRecord[] = [];

  if (rpcRes.error) {
    if (!isMissingRpcError(rpcRes.error)) {
      return { ok: false, kind: "database_error" };
    }

    // Migration 000500 has not been manually applied yet: degrade safely under
    // existing RLS policies on `ticket_categories` (when open) without faking PII.
    availabilityPendingMigration = true;
    const { data: fallbackCats, error: fallbackCatsError } = await supabase
      .from("ticket_categories")
      .select(
        "id, event_id, name, description, quantity, sort_order, is_active, registration_start_at, registration_end_at"
      )
      .eq("event_id", eventRow.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (fallbackCatsError) {
      return { ok: false, kind: "database_error" };
    }

    categories = (fallbackCats ?? []).map((cat) => ({
      id: cat.id,
      eventId: cat.event_id,
      name: cat.name,
      description: cat.description ?? "",
      quantity: cat.quantity,
      sortOrder: cat.sort_order,
      isActive: Boolean(cat.is_active),
      registrationStartAt: cat.registration_start_at,
      registrationEndAt: cat.registration_end_at,
      activeRegistrations: 0,
      totalRegistrations: 0,
    }));
  } else {
    const rpcRows = (rpcRes.data ?? []) as PublicTicketSummaryRpcRow[];
    if (rpcRows.length === 0) {
      // Inactive/suspended org or unpublished event returns 0 rows -> treat as 404
      return { ok: false, kind: "not_found" };
    }

    const first = rpcRows[0]!;
    organizationName = first.organization_name || eventRow.organizer_name;
    organizationLogoPath = eventRow.logo_path ?? first.organization_logo_path;
    eventNonCancelledRegistrations = Math.max(
      0,
      Number(first.event_non_cancelled_registrations ?? 0)
    );

    categories = rpcRows
      .filter((row) => Boolean(row.category_id && row.category_name))
      .map((row) => ({
        id: row.category_id!,
        eventId: eventRow.id,
        name: row.category_name!,
        description: row.category_description ?? "",
        quantity: Number(row.category_quantity ?? 1),
        sortOrder: Number(row.category_sort_order ?? 0),
        isActive: true,
        registrationStartAt: row.category_registration_start_at,
        registrationEndAt: row.category_registration_end_at,
        activeRegistrations: Math.max(
          0,
          Number(row.category_active_registrations ?? 0)
        ),
        totalRegistrations: Math.max(
          0,
          Number(row.category_active_registrations ?? 0)
        ),
      }));
  }

  // Load strictly visible sections + enabled fields when form is publicly readable
  const [sectionsRes, fieldsRes] = await Promise.all([
    supabase
      .from("event_sections")
      .select("id, section_type, title, sort_order, is_visible, content")
      .eq("event_page_id", pageRes.data.id)
      .eq("is_visible", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    formRes.data
      ? supabase
          .from("registration_fields")
          .select(
            "id, field_key, label, field_type, is_required, options, validation_rules, sort_order, is_enabled"
          )
          .eq("registration_form_id", formRes.data.id)
          .eq("is_enabled", true)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (sectionsRes.error || fieldsRes.error) {
    return { ok: false, kind: "database_error" };
  }

  const { dateLabel, timeLabel } = formatEventDateRange(
    eventRow.start_at,
    eventRow.end_at,
    eventRow.timezone
  );

  const eventBannerUrl = getPublicMediaUrl(supabase, eventRow.banner_path);
  const eventLogoUrl = getPublicMediaUrl(supabase, eventRow.logo_path);
  const galleryPaths = normalizeStringArray(eventRow.gallery_paths);
  const galleryItems = galleryPaths.flatMap((path) => {
    const url = getPublicMediaUrl(supabase, path);
    return url ? [{ path, url }] : [];
  });

  const builderEventBase: BuilderEventContext = {
    id: eventRow.id,
    organizationId: eventRow.organization_id,
    organizationName,
    organizationLogoUrl: getPublicMediaUrl(supabase, organizationLogoPath),
    name: eventRow.name,
    slug: eventRow.slug,
    description: eventRow.description ?? "",
    category: eventRow.category,
    startAt: eventRow.start_at,
    endAt: eventRow.end_at,
    timezone: eventRow.timezone,
    dateLabel,
    timeLabel,
    eventMode: eventRow.event_mode as "online" | "offline",
    venueName: eventRow.venue_name,
    venueAddress: eventRow.venue_address,
    onlineMeetingUrl: eventRow.online_meeting_url ?? null,
    promoVideoUrl: eventRow.promo_video_url ?? null,
    galleryItems,
    organizerName: eventRow.organizer_name,
    organizerEmail: "",
    organizerPhone: null,
    eventBannerPath: eventRow.banner_path,
    eventBannerUrl,
    eventLogoUrl,
    maxCapacity: eventRow.max_capacity,
    status: eventRow.status as EventLifecycleStatus,
    coverTheme: pickEventCoverTheme(0),
  };

  const theme = normalizeBuilderTheme(pageRes.data.theme, builderEventBase);
  const sections: BuilderSection[] = (sectionsRes.data ?? [])
    .map((row) => normalizeBuilderSection(row))
    .filter((sec): sec is BuilderSection => sec !== null && sec.isVisible);

  const referencedPaths = extractMediaPathsFromPageData(theme, sections);
  if (eventRow.banner_path) {
    referencedPaths.push(eventRow.banner_path);
  }
  const mediaUrlMap: Record<string, string> = {};
  for (const path of referencedPaths) {
    const url = getPublicMediaUrl(supabase, path);
    if (url) {
      mediaUrlMap[path] = url;
    }
  }

  const rawHighlights = Array.isArray(pageRes.data.highlights)
    ? pageRes.data.highlights.filter(
        (h): h is string => typeof h === "string" && h.trim().length > 0
      )
    : [];

  const enabledFields: RegistrationFieldConfig[] = (fieldsRes.data ?? [])
    .map((row) => normalizeRegistrationField(row))
    .filter((f): f is RegistrationFieldConfig => f !== null && f.isEnabled);

  const registrationForm: RegistrationFormDefinition | null = formRes.data
    ? {
        id: formRes.data.id,
        eventId: eventRow.id,
        title: formRes.data.title,
        description: formRes.data.description ?? "",
        isActive: Boolean(formRes.data.is_active),
        fields: enabledFields,
      }
    : null;

  const now = new Date();
  const capacitySnapshot = getEventCapacitySnapshot(
    {
      id: eventRow.id,
      status: eventRow.status as EventLifecycleStatus,
      registrationOpen: Boolean(eventRow.registration_open),
      timezone: eventRow.timezone,
      registrationStartAt: eventRow.registration_start_at,
      registrationEndAt: eventRow.registration_end_at,
      maxCapacity: eventRow.max_capacity,
      nonCancelledRegistrations: eventNonCancelledRegistrations,
    },
    categories,
    now
  );

  const ticketAvailability = categories.map((cat) =>
    getTicketCategoryAvailability(cat, capacitySnapshot, {
      requirePublishedAndOpen: true,
      now,
    })
  );

  const hasUsableForm = Boolean(
    registrationForm &&
      registrationForm.isActive &&
      registrationForm.fields.length > 0
  );

  const registrationGate = derivePublicRegistrationGate({
    registrationOpen: Boolean(eventRow.registration_open),
    windowStatus: capacitySnapshot.windowStatus,
    registrationStartAt: eventRow.registration_start_at,
    registrationEndAt: eventRow.registration_end_at,
    timezone: eventRow.timezone,
    eventRemainingCapacity: capacitySnapshot.remainingCapacity,
    ticketAvailability,
    hasUsableForm,
  });

  const bannerPath = theme.bannerPath ?? eventRow.banner_path;
  const bannerUrl = bannerPath ? mediaUrlMap[bannerPath] ?? null : null;

  return {
    ok: true,
    data: {
      event: {
        ...builderEventBase,
        registrationOpen: Boolean(eventRow.registration_open),
        registrationStartAt: eventRow.registration_start_at,
        registrationEndAt: eventRow.registration_end_at,
        status: eventRow.status as EventLifecycleStatus,
        bannerUrl,
        logoUrl: builderEventBase.organizationLogoUrl,
        venueAddress: eventRow.venue_address,
      },
      page: {
        pageId: pageRes.data.id,
        templateKey: normalizeBuilderTemplateKey(pageRes.data.template_key),
        heading: pageRes.data.heading,
        description: pageRes.data.description ?? "",
        highlights: rawHighlights,
        theme,
        sections,
      },
      mediaUrlMap,
      registrationForm,
      capacitySnapshot,
      ticketAvailability,
      registrationGate,
      availabilityPendingMigration,
      canonicalPath: buildPublicEventPath(eventRow.slug),
      siteOrigin: getConfiguredSiteOrigin(),
    },
  };
}
