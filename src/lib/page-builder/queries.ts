import { createClient } from "@/lib/supabase/server";
import { isMissingColumnError } from "@/lib/supabase/schema-compat";
import { getPublicMediaUrl } from "@/lib/supabase/storage";
import { normalizeStringArray } from "@/lib/events/media-links";
import {
  formatEventDateRange,
  pickEventCoverTheme,
} from "@/lib/events/formatting";
import {
  createDefaultInitialSections,
  createDefaultThemeConfig,
} from "@/lib/page-builder/defaults";
import {
  UUID_REGEX,
  extractMediaPathsFromPageData,
  normalizeBuilderSection,
  normalizeBuilderTemplateKey,
  normalizeBuilderTheme,
} from "@/lib/page-builder/validation";
import { getSavedEventRegistrationForm } from "@/lib/registration-form/queries";
import { getSavedEventTicketPreview } from "@/lib/tickets/queries";
import type { RegistrationFormDefinition } from "@/types/registration-form";
import type { TicketCategoryAvailability } from "@/types/tickets";
import {
  PAGE_BUILDER_TEMPLATE_KEY,
  type BuilderEventContext,
  type BuilderPageState,
  type BuilderSection,
} from "@/types/page-builder";

export type EventPageBuilderLoadResult =
  | {
      ok: true;
      event: BuilderEventContext;
      page: BuilderPageState;
      mediaUrlMap: Record<string, string>;
      registrationForm: RegistrationFormDefinition | null;
      ticketPreview: TicketCategoryAvailability[];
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

export async function getEventLandingPageBuilderData(
  eventId: string
): Promise<EventPageBuilderLoadResult> {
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
    .select("id, organization_name, logo_path, status")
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
      organizationStatus:
        orgRow.status === "suspended" ? "suspended" : "inactive",
    };
  }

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
    organizer_email: string;
    organizer_phone: string | null;
    banner_path: string | null;
    logo_path: string | null;
    max_capacity: number;
    status: string;
  } | null = null;

  const fullEventRes = await supabase
    .from("events")
    .select(
      "id, organization_id, name, slug, description, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, online_meeting_url, promo_video_url, gallery_paths, organizer_name, organizer_email, organizer_phone, banner_path, logo_path, max_capacity, status"
    )
    .eq("id", eventId)
    .eq("organization_id", orgRow.id)
    .maybeSingle();

  let eventError = fullEventRes.error;
  eventRow = fullEventRes.data;

  if (eventError && isMissingColumnError(eventError)) {
    const legacyEventRes = await supabase
      .from("events")
      .select(
        "id, organization_id, name, slug, description, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, organizer_name, organizer_email, organizer_phone, banner_path, logo_path, max_capacity, status"
      )
      .eq("id", eventId)
      .eq("organization_id", orgRow.id)
      .maybeSingle();
    eventError = legacyEventRes.error;
    eventRow = legacyEventRes.data;
  }

  if (eventError) {
    return { ok: false, kind: "database_error" };
  }

  if (!eventRow) {
    return { ok: false, kind: "not_found" };
  }

  const { dateLabel, timeLabel } = formatEventDateRange(
    eventRow.start_at,
    eventRow.end_at,
    eventRow.timezone
  );

  const galleryPaths = normalizeStringArray(eventRow.gallery_paths);
  const galleryItems = galleryPaths.flatMap((path) => {
    const url = getPublicMediaUrl(supabase, path);
    return url ? [{ path, url }] : [];
  });

  const eventContext: BuilderEventContext = {
    id: eventRow.id,
    organizationId: orgRow.id,
    organizationName: orgRow.organization_name,
    organizationLogoUrl: getPublicMediaUrl(supabase, orgRow.logo_path),
    name: eventRow.name,
    slug: eventRow.slug,
    description: eventRow.description,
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
    organizerEmail: eventRow.organizer_email,
    organizerPhone: eventRow.organizer_phone,
    eventBannerPath: eventRow.banner_path,
    eventBannerUrl: getPublicMediaUrl(supabase, eventRow.banner_path),
    eventLogoUrl: getPublicMediaUrl(supabase, eventRow.logo_path),
    maxCapacity: eventRow.max_capacity,
    status: eventRow.status as "draft" | "published" | "cancelled",
    coverTheme: pickEventCoverTheme(0),
  };

  // Step 1: Load existing event_page or idempotently initialize one.
  const { data: existingPage, error: pageLookupError } = await supabase
    .from("event_pages")
    .select("id, event_id, template_key, heading, description, highlights, theme")
    .eq("event_id", eventRow.id)
    .maybeSingle();

  if (pageLookupError) {
    return { ok: false, kind: "database_error" };
  }

  let pageRow = existingPage;
  let createdPageHere = false;

  if (!pageRow) {
    const defaultTheme = createDefaultThemeConfig(eventContext);
    const defaultHighlights: string[] = [];

    const { data: insertedPage, error: pageInsertError } = await supabase
      .from("event_pages")
      .insert({
        event_id: eventRow.id,
        template_key: PAGE_BUILDER_TEMPLATE_KEY,
        heading: eventRow.name,
        description: eventRow.description ?? "",
        highlights: defaultHighlights,
        theme: defaultTheme,
      })
      .select("id, event_id, template_key, heading, description, highlights, theme")
      .single();

    if (!pageInsertError && insertedPage) {
      pageRow = insertedPage;
      createdPageHere = true;
    } else if (pageInsertError?.code === "23505") {
      // Concurrent request won the unique event_id insert: reload safely.
      const { data: racedPage, error: raceReloadError } = await supabase
        .from("event_pages")
        .select(
          "id, event_id, template_key, heading, description, highlights, theme"
        )
        .eq("event_id", eventRow.id)
        .maybeSingle();

      if (raceReloadError || !racedPage) {
        return { ok: false, kind: "database_error" };
      }
      pageRow = racedPage;
    } else {
      return { ok: false, kind: "database_error" };
    }
  }

  // Step 2: Seed starter sections ONLY if this request created the initial page
  // and zero sections exist yet (never re-seed if a user later deletes all sections).
  if (createdPageHere) {
    const { count: existingSectionsCount, error: countCheckError } =
      await supabase
        .from("event_sections")
        .select("id", { count: "exact", head: true })
        .eq("event_page_id", pageRow.id);

    if (countCheckError) {
      return { ok: false, kind: "database_error" };
    }

    if ((existingSectionsCount ?? 0) === 0) {
      const starterSections = createDefaultInitialSections(eventContext);
      const { error: seedError } = await supabase
        .from("event_sections")
        .insert(
          starterSections.map((section, idx) => ({
            event_page_id: pageRow.id,
            section_type: section.sectionType,
            title: section.title,
            content: section.content,
            sort_order: idx,
            is_visible: section.isVisible,
          }))
        );

      if (seedError) {
        return { ok: false, kind: "database_error" };
      }
    }
  }

  const { data: sectionRows, error: sectionsError } = await supabase
    .from("event_sections")
    .select("id, section_type, title, sort_order, is_visible, content")
    .eq("event_page_id", pageRow.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (sectionsError) {
    return { ok: false, kind: "database_error" };
  }

  const rawHighlights = Array.isArray(pageRow.highlights)
    ? pageRow.highlights.filter(
        (item): item is string => typeof item === "string" && item.trim().length > 0
      )
    : [];

  const theme = normalizeBuilderTheme(pageRow.theme, eventContext);
  const sections: BuilderSection[] = (sectionRows ?? [])
    .map((row) => normalizeBuilderSection(row))
    .filter((item): item is BuilderSection => item !== null);

  const referencedPaths = extractMediaPathsFromPageData(theme, sections);
  const mediaUrlMap: Record<string, string> = {};
  for (const path of referencedPaths) {
    const url = getPublicMediaUrl(supabase, path);
    if (url) {
      mediaUrlMap[path] = url;
    }
  }

  const [registrationForm, ticketPreview] = await Promise.all([
    getSavedEventRegistrationForm(supabase, eventRow.id),
    getSavedEventTicketPreview(supabase, eventRow.id, {
      requirePublishedAndOpen: false,
    }),
  ]);

  return {
    ok: true,
    event: eventContext,
    page: {
      pageId: pageRow.id,
      templateKey: normalizeBuilderTemplateKey(pageRow.template_key),
      heading: pageRow.heading,
      description: pageRow.description ?? "",
      highlights: rawHighlights,
      theme,
      sections,
    },
    mediaUrlMap,
    registrationForm,
    ticketPreview,
  };
}
