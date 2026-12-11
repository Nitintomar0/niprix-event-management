import { createClient } from "@/lib/supabase/server";
import { isMissingColumnError } from "@/lib/supabase/schema-compat";
import { getPublicMediaUrl } from "@/lib/supabase/storage";
import { normalizeStringArray } from "@/lib/events/media-links";
import {
  formatEventDateRange,
  formatEventVenueLabel,
  pickEventCoverTheme,
} from "@/lib/events/formatting";
import {
  EVENTS_PAGE_SIZE,
  type DirectoryEventStatus,
  type DirectoryStatusFilter,
  type DirectoryTimeframeFilter,
} from "@/lib/events/directory-params";
import type { EventCoverTheme } from "@/types/dashboard";

export type DbEventStatus = DirectoryEventStatus;

export interface DirectoryEventItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  startAt: string;
  endAt: string;
  timezone: string;
  dateLabel: string;
  timeLabel: string;
  eventMode: "online" | "offline";
  venueLabel: string;
  status: DbEventStatus;
  registrationOpen: boolean;
  timeframe: "upcoming" | "past";
  registrations: number;
  capacity: number;
  remainingSeats: number;
  bannerUrl: string | null;
  logoUrl: string | null;
  coverTheme: EventCoverTheme;
}

export interface OrganizationEventStats {
  total: number;
  draft: number;
  published: number;
  cancelled: number;
}

export interface EventsDirectoryQueryInput {
  page?: number;
  search?: string;
  status?: DirectoryStatusFilter;
  timeframe?: DirectoryTimeframeFilter;
}

export type EventsDirectoryResult =
  | {
      ok: true;
      organizationName: string;
      events: DirectoryEventItem[];
      stats: OrganizationEventStats;
      filteredTotalCount: number;
      currentPage: number;
      totalPages: number;
      pageSize: number;
      redirectPage?: number;
    }
  | {
      ok: false;
      kind:
        | "unauthenticated"
        | "missing_organization"
        | "restricted"
        | "database_error";
      accountEmail?: string;
      organizationName?: string;
      organizationStatus?: "inactive" | "suspended";
    };

export type OrganizationDefaultsResult =
  | {
      ok: true;
      defaults: {
        organizationName: string;
        email: string;
        phone: string | null;
      };
    }
  | {
      ok: false;
      kind:
        | "unauthenticated"
        | "missing_organization"
        | "restricted"
        | "database_error";
      accountEmail?: string;
      organizationName?: string;
      organizationStatus?: "inactive" | "suspended";
    };

export interface EditableEventRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string;
  startAt: string;
  endAt: string;
  timezone: string;
  eventMode: "online" | "offline";
  venueName: string | null;
  venueAddress: string | null;
  onlineMeetingUrl: string | null;
  promoVideoUrl: string | null;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string | null;
  bannerPath: string | null;
  logoPath: string | null;
  bannerUrl: string | null;
  logoUrl: string | null;
  galleryPaths: string[];
  galleryItems: Array<{ path: string; url: string }>;
  bonusMediaSchemaAvailable: boolean;
  maxCapacity: number;
  status: DbEventStatus;
  registrationOpen: boolean;
  nonCancelledRegistrations: number;
  totalRegistrations: number;
  allocatedActiveTickets: number;
}

export type EditEventFetchResult =
  | { ok: true; event: EditableEventRecord; organizationName: string }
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

const REGISTRATION_COUNT_CONCURRENCY = 5;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ActiveOrgResolution =
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createClient>>;
      organizationId: string;
      organizationName: string;
      email: string;
      phone: string | null;
    }
  | {
      ok: false;
      kind:
        | "unauthenticated"
        | "missing_organization"
        | "restricted"
        | "database_error";
      accountEmail?: string;
      organizationName?: string;
      organizationStatus?: "inactive" | "suspended";
    };

async function requireActiveOrganizationForEvents(): Promise<ActiveOrgResolution> {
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
    .select("id, organization_name, email, phone, status")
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

  return {
    ok: true,
    supabase,
    organizationId: orgRow.id,
    organizationName: orgRow.organization_name,
    email: orgRow.email,
    phone: orgRow.phone,
  };
}

/**
 * Escapes user search input for safe PostgREST `.or()` `ilike` queries across
 * event metadata columns without risking filter syntax breakouts or unintended wildcards.
 */
function buildEventSearchOrFilter(rawSearch: string): string | null {
  const sanitized = rawSearch.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  if (!sanitized) {
    return null;
  }

  const escaped = sanitized
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\*/g, "")
    .replace(/%/g, "\\%")
    .replace(/_/g, "\\_");

  if (!escaped) {
    // Non-empty wildcard-only search term (e.g. "***") should safely match nothing.
    return "id.eq.00000000-0000-0000-0000-000000000000";
  }

  const pattern = `"%${escaped}%"`;
  return [
    `name.ilike.${pattern}`,
    `category.ilike.${pattern}`,
    `slug.ilike.${pattern}`,
    `venue_name.ilike.${pattern}`,
    `venue_address.ilike.${pattern}`,
  ].join(",");
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) {
    return [];
  }

  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const currentIndex = nextIndex;
        nextIndex += 1;
        const item = items[currentIndex];
        if (item !== undefined) {
          results[currentIndex] = await worker(item);
        }
      }
    })
  );

  return results;
}

export async function getOrganizationDefaults(): Promise<OrganizationDefaultsResult> {
  const orgResolution = await requireActiveOrganizationForEvents();
  if (!orgResolution.ok) {
    return orgResolution;
  }

  return {
    ok: true,
    defaults: {
      organizationName: orgResolution.organizationName,
      email: orgResolution.email,
      phone: orgResolution.phone,
    },
  };
}

export async function getOrganizationEventsDirectory(
  input: EventsDirectoryQueryInput = {}
): Promise<EventsDirectoryResult> {
  const orgResolution = await requireActiveOrganizationForEvents();
  if (!orgResolution.ok) {
    return orgResolution;
  }

  const { supabase, organizationId, organizationName } = orgResolution;

  const requestedPage =
    typeof input.page === "number" &&
    Number.isInteger(input.page) &&
    input.page >= 1
      ? input.page
      : 1;
  const statusFilter: DirectoryStatusFilter = input.status ?? "all";
  const timeframeFilter: DirectoryTimeframeFilter = input.timeframe ?? "all";
  const searchOrFilter = buildEventSearchOrFilter(input.search ?? "");

  const nowIso = new Date().toISOString();
  const nowMs = Date.parse(nowIso);

  const applyDirectoryFilters = <Q,>(query: Q): Q => {
    interface FilterChain {
      eq(column: string, value: string): FilterChain;
      lt(column: string, value: string): FilterChain;
      gte(column: string, value: string): FilterChain;
      or(filters: string): FilterChain;
    }

    let scoped = (query as unknown as FilterChain).eq(
      "organization_id",
      organizationId
    );

    if (statusFilter !== "all") {
      scoped = scoped.eq("status", statusFilter);
    }

    if (timeframeFilter === "past") {
      scoped = scoped.lt("end_at", nowIso);
    } else if (timeframeFilter === "upcoming") {
      scoped = scoped.gte("end_at", nowIso);
    }

    if (searchOrFilter) {
      scoped = scoped.or(searchOrFilter);
    }

    return scoped as unknown as Q;
  };

  const filteredCountQuery = applyDirectoryFilters(
    supabase.from("events").select("id", { count: "exact", head: true })
  );

  // Fetch exact org-wide status counts + exact filtered total count before
  // querying the paginated slice so out-of-range pages are normalized cleanly.
  const [draftCountRes, publishedCountRes, cancelledCountRes, filteredCountRes] =
    await Promise.all([
      supabase
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .eq("status", "draft"),
      supabase
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .eq("status", "published"),
      supabase
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .eq("status", "cancelled"),
      filteredCountQuery,
    ]);

  if (
    draftCountRes.error ||
    publishedCountRes.error ||
    cancelledCountRes.error ||
    filteredCountRes.error
  ) {
    return { ok: false, kind: "database_error" };
  }

  const draft = draftCountRes.count ?? 0;
  const published = publishedCountRes.count ?? 0;
  const cancelled = cancelledCountRes.count ?? 0;
  const stats: OrganizationEventStats = {
    total: draft + published + cancelled,
    draft,
    published,
    cancelled,
  };

  const filteredTotalCount = filteredCountRes.count ?? 0;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredTotalCount / EVENTS_PAGE_SIZE)
  );

  if (requestedPage > totalPages) {
    return {
      ok: true,
      organizationName,
      events: [],
      stats,
      filteredTotalCount,
      currentPage: totalPages,
      totalPages,
      pageSize: EVENTS_PAGE_SIZE,
      redirectPage: totalPages,
    };
  }

  if (filteredTotalCount === 0) {
    return {
      ok: true,
      organizationName,
      events: [],
      stats,
      filteredTotalCount: 0,
      currentPage: 1,
      totalPages: 1,
      pageSize: EVENTS_PAGE_SIZE,
    };
  }

  const from = (requestedPage - 1) * EVENTS_PAGE_SIZE;
  const to = from + EVENTS_PAGE_SIZE - 1;

  const eventsRes = await applyDirectoryFilters(
    supabase
      .from("events")
      .select(
        "id, name, slug, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, status, registration_open, max_capacity, banner_path, logo_path"
      )
  )
    .order("start_at", { ascending: false })
    .order("id", { ascending: true })
    .range(from, to);

  if (eventsRes.error) {
    return { ok: false, kind: "database_error" };
  }

  const rows = eventsRes.data ?? [];

  // Execute exact head/count registration queries with bounded concurrency
  // across the current page (max 25 events) and fail explicitly on any error.
  const countResults = await mapWithConcurrency(
    rows,
    REGISTRATION_COUNT_CONCURRENCY,
    async (row) => {
      const res = await supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", row.id)
        .neq("status", "cancelled");
      return { eventId: row.id, count: res.count, error: res.error };
    }
  );

  if (
    countResults.some(
      (item) => Boolean(item.error) || item.count === null
    )
  ) {
    return { ok: false, kind: "database_error" };
  }

  const countByEventId = new Map<string, number>();
  for (const item of countResults) {
    countByEventId.set(item.eventId, item.count ?? 0);
  }

  const events: DirectoryEventItem[] = rows.map((row, idx) => {
    const registrations = countByEventId.get(row.id) ?? 0;
    const capacity = Math.max(1, row.max_capacity);
    const { dateLabel, timeLabel } = formatEventDateRange(
      row.start_at,
      row.end_at,
      row.timezone
    );
    const endMs = new Date(row.end_at).getTime();
    const timeframe: "upcoming" | "past" = endMs < nowMs ? "past" : "upcoming";

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      category: row.category,
      startAt: row.start_at,
      endAt: row.end_at,
      timezone: row.timezone,
      dateLabel,
      timeLabel,
      eventMode: row.event_mode as "online" | "offline",
      venueLabel: formatEventVenueLabel({
        eventMode: row.event_mode as "online" | "offline",
        venueName: row.venue_name,
        venueAddress: row.venue_address,
      }),
      status: row.status as DbEventStatus,
      registrationOpen: Boolean(row.registration_open),
      timeframe,
      registrations,
      capacity,
      remainingSeats: Math.max(0, capacity - registrations),
      bannerUrl: getPublicMediaUrl(supabase, row.banner_path),
      logoUrl: getPublicMediaUrl(supabase, row.logo_path),
      coverTheme: pickEventCoverTheme(from + idx),
    };
  });

  return {
    ok: true,
    organizationName,
    events,
    stats,
    filteredTotalCount,
    currentPage: requestedPage,
    totalPages,
    pageSize: EVENTS_PAGE_SIZE,
  };
}

export async function getOrganizationEventForEdit(
  eventId: string
): Promise<EditEventFetchResult> {
  if (!UUID_PATTERN.test(eventId)) {
    return { ok: false, kind: "not_found" };
  }

  const orgResolution = await requireActiveOrganizationForEvents();
  if (!orgResolution.ok) {
    return orgResolution;
  }

  const { supabase, organizationId, organizationName } = orgResolution;

  let bonusMediaSchemaAvailable = true;
  let eventRow: {
    id: string;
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
    registration_open: boolean;
  } | null = null;

  const fullEventRes = await supabase
    .from("events")
    .select(
      "id, name, slug, description, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, online_meeting_url, promo_video_url, gallery_paths, organizer_name, organizer_email, organizer_phone, banner_path, logo_path, max_capacity, status, registration_open"
    )
    .eq("id", eventId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  let eventError = fullEventRes.error;
  eventRow = fullEventRes.data;

  if (eventError && isMissingColumnError(eventError)) {
    bonusMediaSchemaAvailable = false;
    const legacyEventRes = await supabase
      .from("events")
      .select(
        "id, name, slug, description, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, organizer_name, organizer_email, organizer_phone, banner_path, logo_path, max_capacity, status, registration_open"
      )
      .eq("id", eventId)
      .eq("organization_id", organizationId)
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

  const [nonCancelledRes, totalRegRes, activeTicketsRes] = await Promise.all([
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventRow.id)
      .neq("status", "cancelled"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventRow.id),
    supabase
      .from("ticket_categories")
      .select("quantity")
      .eq("event_id", eventRow.id)
      .eq("is_active", true),
  ]);

  if (nonCancelledRes.error || totalRegRes.error || activeTicketsRes.error) {
    return { ok: false, kind: "database_error" };
  }

  const allocatedActiveTickets = (activeTicketsRes.data ?? []).reduce(
    (sum, item) => sum + (Number.isFinite(item.quantity) ? item.quantity : 0),
    0
  );

  const normalizedGalleryPaths = normalizeStringArray(eventRow.gallery_paths);
  const galleryItems = normalizedGalleryPaths.flatMap((path) => {
    const url = getPublicMediaUrl(supabase, path);
    return url ? [{ path, url }] : [];
  });

  return {
    ok: true,
    organizationName,
    event: {
      id: eventRow.id,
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
      onlineMeetingUrl: eventRow.online_meeting_url ?? null,
      promoVideoUrl: eventRow.promo_video_url ?? null,
      organizerName: eventRow.organizer_name,
      organizerEmail: eventRow.organizer_email,
      organizerPhone: eventRow.organizer_phone,
      bannerPath: eventRow.banner_path,
      logoPath: eventRow.logo_path,
      bannerUrl: getPublicMediaUrl(supabase, eventRow.banner_path),
      logoUrl: getPublicMediaUrl(supabase, eventRow.logo_path),
      galleryPaths: normalizedGalleryPaths,
      galleryItems,
      bonusMediaSchemaAvailable,
      maxCapacity: eventRow.max_capacity,
      status: eventRow.status as DbEventStatus,
      registrationOpen: eventRow.registration_open,
      nonCancelledRegistrations: nonCancelledRes.count ?? 0,
      totalRegistrations: totalRegRes.count ?? 0,
      allocatedActiveTickets,
    },
  };
}
