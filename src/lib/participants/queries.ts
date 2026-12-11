import { createClient } from "@/lib/supabase/server";
import {
  formatEventDateRange,
  formatEventVenueLabel,
} from "@/lib/events/formatting";
import { resolveSafeEventTimeZone } from "@/lib/events/validation";
import { buildDailyRegistrationTrend } from "@/lib/dashboard/trends";
import { getEventCapacitySnapshot, getTicketCategoryAvailability } from "@/lib/tickets/capacity";
import {
  CSV_EXPORT_BATCH_SIZE,
  MAX_CSV_EXPORT_ROWS,
  PARTICIPANTS_PAGE_SIZE,
  UUID_REGEX,
  buildParticipantSearchOrFilter,
  computeParticipantDateBoundsUtc,
} from "@/lib/participants/validation";
import type { ExportParticipantRow } from "@/lib/participants/export";
import type { RegistrationStatus } from "@/types/dashboard";
import type { RegistrationFieldType } from "@/types/registration-form";
import type { EventLifecycleStatus, TicketCategoryRecord } from "@/types/tickets";
import type {
  EventParticipantsAnalytics,
  EventSummaryHeaderContext,
  OrganizationParticipantsSummary,
  ParsedParticipantQueryParams,
  ParticipantAnswerSnapshot,
  ParticipantDetailRecord,
  ParticipantFilterOption,
  ParticipantListItem,
  ParticipantSortOption,
  ParticipantStatusFilter,
  ParticipantsWorkspacePayload,
  TicketCategoryAnalyticsRow,
} from "@/types/participants";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

type ActiveOrgResolution =
  | {
      ok: true;
      supabase: SupabaseServerClient;
      organizationId: string;
      organizationName: string;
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

export type ParticipantsWorkspaceResult =
  | { ok: true; data: ParticipantsWorkspacePayload }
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

export type ParticipantDetailResult =
  | { ok: true; participant: ParticipantDetailRecord }
  | {
      ok: false;
      kind:
        | "unauthenticated"
        | "missing_organization"
        | "restricted"
        | "not_found"
        | "database_error";
      error: string;
    };

export type ParticipantsCsvExportQueryResult =
  | {
      ok: true;
      rows: ExportParticipantRow[];
      timezoneLabel: string;
      filenameSlug: string;
    }
  | {
      ok: false;
      kind:
        | "unauthenticated"
        | "missing_organization"
        | "restricted"
        | "not_found"
        | "export_limit_exceeded"
        | "database_error";
      error: string;
      totalCount?: number;
      maxRows?: number;
    };

interface DbOwnedEventSummary {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  category: string;
  start_at: string;
  end_at: string;
  timezone: string;
  event_mode: string;
  venue_name: string | null;
  venue_address: string | null;
  status: string;
  registration_open: boolean;
  max_capacity: number;
  registration_start_at: string | null;
  registration_end_at: string | null;
}

interface DbRegistrationRow {
  id: string;
  event_id: string;
  ticket_category_id: string;
  registration_code: string;
  participant_name: string;
  email: string;
  phone: string | null;
  status: string;
  created_at: string;
}

const CONCURRENCY_LIMIT = 5;

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const idx = nextIndex;
        nextIndex += 1;
        const item = items[idx];
        if (item !== undefined) {
          results[idx] = await worker(item);
        }
      }
    })
  );

  return results;
}

async function requireActiveOrgForParticipants(): Promise<ActiveOrgResolution> {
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
      organizationStatus:
        orgRow.status === "suspended" ? "suspended" : "inactive",
    };
  }

  return {
    ok: true,
    supabase,
    organizationId: orgRow.id,
    organizationName: orgRow.organization_name,
  };
}

function formatRegistrationTimestamp(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: resolveSafeEventTimeZone(timeZone),
      month: "short",
      day: "2-digit",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  } catch {
    return date.toUTCString();
  }
}

function applyRegistrationFilters<Q>(
  query: Q,
  options: {
    scopedEventIds: string[];
    ticketCategoryId: string;
    status: ParticipantStatusFilter;
    searchOrFilter: string | null;
    startUtcIso: string | null;
    endExclusiveUtcIso: string | null;
    ticketBelongsScope: boolean;
  }
): Q {
  interface FilterChain {
    in(column: string, values: string[]): FilterChain;
    eq(column: string, value: string): FilterChain;
    gte(column: string, value: string): FilterChain;
    lt(column: string, value: string): FilterChain;
    or(filters: string): FilterChain;
  }

  let scoped = (query as unknown as FilterChain).in(
    "event_id",
    options.scopedEventIds
  );

  if (options.ticketCategoryId !== "all") {
    // Reject cross-org or out-of-scope ticket filter IDs safely
    scoped = options.ticketBelongsScope
      ? scoped.eq("ticket_category_id", options.ticketCategoryId)
      : scoped.eq("id", "00000000-0000-0000-0000-000000000000");
  }

  if (options.status !== "all") {
    scoped = scoped.eq("status", options.status);
  }

  if (options.startUtcIso) {
    scoped = scoped.gte("created_at", options.startUtcIso);
  }

  if (options.endExclusiveUtcIso) {
    scoped = scoped.lt("created_at", options.endExclusiveUtcIso);
  }

  if (options.searchOrFilter) {
    scoped = scoped.or(options.searchOrFilter);
  }

  return scoped as unknown as Q;
}

function applyRegistrationSort<Q>(
  query: Q,
  sort: ParticipantSortOption
): Q {
  interface OrderChain {
    order(column: string, options: { ascending: boolean }): OrderChain;
  }

  const chain = query as unknown as OrderChain;
  switch (sort) {
    case "oldest":
      return chain
        .order("created_at", { ascending: true })
        .order("id", { ascending: true }) as unknown as Q;
    case "name_asc":
      return chain
        .order("participant_name", { ascending: true })
        .order("id", { ascending: true }) as unknown as Q;
    case "code_asc":
      return chain
        .order("registration_code", { ascending: true })
        .order("id", { ascending: true }) as unknown as Q;
    case "newest":
    default:
      return chain
        .order("created_at", { ascending: false })
        .order("id", { ascending: false }) as unknown as Q;
  }
}

/**
 * Loads organization-wide participant management metrics, options, and paginated rows.
 */
export async function getOrganizationParticipantsWorkspaceData(
  params: ParsedParticipantQueryParams
): Promise<ParticipantsWorkspaceResult> {
  const orgResolution = await requireActiveOrgForParticipants();
  if (!orgResolution.ok) {
    return orgResolution;
  }

  const { supabase, organizationId, organizationName } = orgResolution;

  const { data: ownedEventsRaw, error: eventsError } = await supabase
    .from("events")
    .select(
      "id, organization_id, name, slug, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, status, registration_open, max_capacity, registration_start_at, registration_end_at"
    )
    .eq("organization_id", organizationId)
    .order("start_at", { ascending: false });

  if (eventsError) {
    return { ok: false, kind: "database_error" };
  }

  const ownedEvents = (ownedEventsRaw ?? []) as DbOwnedEventSummary[];
  const eventMap = new Map(ownedEvents.map((ev) => [ev.id, ev]));
  const ownedEventIds = ownedEvents.map((ev) => ev.id);

  const eventOptions: ParticipantFilterOption[] = [
    { value: "all", label: "All Events" },
    ...ownedEvents.map((ev) => ({ value: ev.id, label: ev.name })),
  ];

  // Zero-events short-circuit avoids empty `.in()` filters
  if (ownedEventIds.length === 0) {
    return {
      ok: true,
      data: {
        scope: "organization",
        organizationName,
        timezoneContext: "UTC",
        eventHeader: null,
        orgSummary: {
          totalRegistrations: 0,
          occupiedRegistrations: 0,
          confirmedRegistrations: 0,
          cancelledRegistrations: 0,
          activePublishedEvents: 0,
          filteredCount: 0,
        },
        eventAnalytics: null,
        participants: [],
        filteredTotalCount: 0,
        currentPage: 1,
        totalPages: 1,
        pageSize: PARTICIPANTS_PAGE_SIZE,
        eventOptions,
        ticketOptions: [{ value: "all", label: "All Ticket Categories" }],
      },
    };
  }

  // Enforce strict organization ownership on optional `eventId` query parameter
  const scopedEventIds =
    params.eventId !== "all"
      ? eventMap.has(params.eventId)
        ? [params.eventId]
        : []
      : ownedEventIds;

  const { data: ticketRowsRaw, error: ticketsError } =
    scopedEventIds.length > 0
      ? await supabase
          .from("ticket_categories")
          .select("id, event_id, name, sort_order, is_active")
          .in("event_id", scopedEventIds)
          .order("sort_order", { ascending: true })
          .order("name", { ascending: true })
      : {
          data: [] as Array<{
            id: string;
            event_id: string;
            name: string;
            sort_order: number;
            is_active: boolean;
          }>,
          error: null,
        };

  if (ticketsError) {
    return { ok: false, kind: "database_error" };
  }

  const ticketRows = ticketRowsRaw ?? [];
  const ticketNameMap = new Map(ticketRows.map((t) => [t.id, t.name]));

  // For org-wide view when multiple events share ticket names (e.g. "General"),
  // append event name to distinguish ticket dropdown entries clearly.
  const showEventPrefixInTicket = params.eventId === "all";
  const ticketOptions: ParticipantFilterOption[] = [
    { value: "all", label: "All Ticket Categories" },
    ...ticketRows.map((t) => ({
      value: t.id,
      label: showEventPrefixInTicket
        ? `${t.name} (${eventMap.get(t.event_id)?.name ?? "Event"})`
        : t.name,
    })),
  ];

  // Also ensure full ticket names for displayed rows when an invalid eventId wasn't selected
  const ticketBelongsToScope =
    params.ticketCategoryId === "all" || ticketNameMap.has(params.ticketCategoryId);

  const timezoneContext =
    params.eventId !== "all" && eventMap.has(params.eventId)
      ? resolveSafeEventTimeZone(eventMap.get(params.eventId)!.timezone)
      : "UTC";

  const { startUtcIso, endExclusiveUtcIso } = computeParticipantDateBoundsUtc({
    startDate: params.startDate,
    endDate: params.endDate,
    timeZone: timezoneContext,
  });

  const searchOrFilter = buildParticipantSearchOrFilter(params.search);
  const nowIso = new Date().toISOString();

  const activePublishedEvents = ownedEvents.filter(
    (ev) => ev.status === "published" && ev.end_at >= nowIso
  ).length;

  const filterConfig = {
    scopedEventIds:
      scopedEventIds.length > 0
        ? scopedEventIds
        : ["00000000-0000-0000-0000-000000000000"],
    ticketCategoryId: params.ticketCategoryId,
    status: params.status,
    searchOrFilter,
    startUtcIso,
    endExclusiveUtcIso,
    ticketBelongsScope: ticketBelongsToScope,
  };

  const [totalRes, occupiedRes, confirmedRes, cancelledRes, filteredCountRes] =
    await Promise.all([
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .in("event_id", ownedEventIds),
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .in("event_id", ownedEventIds)
        .neq("status", "cancelled"),
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .in("event_id", ownedEventIds)
        .eq("status", "confirmed"),
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .in("event_id", ownedEventIds)
        .eq("status", "cancelled"),
      applyRegistrationFilters(
        supabase.from("registrations").select("id", { count: "exact", head: true }),
        filterConfig
      ),
    ]);

  if (
    totalRes.error ||
    occupiedRes.error ||
    confirmedRes.error ||
    cancelledRes.error ||
    filteredCountRes.error
  ) {
    return { ok: false, kind: "database_error" };
  }

  const filteredTotalCount = filteredCountRes.count ?? 0;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredTotalCount / PARTICIPANTS_PAGE_SIZE)
  );

  const orgSummary: OrganizationParticipantsSummary = {
    totalRegistrations: totalRes.count ?? 0,
    occupiedRegistrations: occupiedRes.count ?? 0,
    confirmedRegistrations: confirmedRes.count ?? 0,
    cancelledRegistrations: cancelledRes.count ?? 0,
    activePublishedEvents,
    filteredCount: filteredTotalCount,
  };

  if (params.page > totalPages && filteredTotalCount > 0) {
    return {
      ok: true,
      data: {
        scope: "organization",
        organizationName,
        timezoneContext,
        eventHeader: null,
        orgSummary,
        eventAnalytics: null,
        participants: [],
        filteredTotalCount,
        currentPage: totalPages,
        totalPages,
        pageSize: PARTICIPANTS_PAGE_SIZE,
        redirectPage: totalPages,
        eventOptions,
        ticketOptions,
      },
    };
  }

  if (filteredTotalCount === 0) {
    return {
      ok: true,
      data: {
        scope: "organization",
        organizationName,
        timezoneContext,
        eventHeader: null,
        orgSummary,
        eventAnalytics: null,
        participants: [],
        filteredTotalCount: 0,
        currentPage: 1,
        totalPages: 1,
        pageSize: PARTICIPANTS_PAGE_SIZE,
        eventOptions,
        ticketOptions,
      },
    };
  }

  const from = (params.page - 1) * PARTICIPANTS_PAGE_SIZE;
  const to = from + PARTICIPANTS_PAGE_SIZE - 1;

  const listQuery = applyRegistrationSort(
    applyRegistrationFilters(
      supabase
        .from("registrations")
        .select(
          "id, event_id, ticket_category_id, registration_code, participant_name, email, phone, status, created_at"
        ),
      filterConfig
    ),
    params.sort
  ).range(from, to);

  const { data: rowsRaw, error: listError } = await listQuery;
  if (listError) {
    return { ok: false, kind: "database_error" };
  }

  const participants: ParticipantListItem[] = (
    (rowsRaw ?? []) as DbRegistrationRow[]
  ).map((row) => {
    const ev = eventMap.get(row.event_id);
    const tz = resolveSafeEventTimeZone(ev?.timezone ?? "UTC");
    return {
      id: row.id,
      registrationCode: row.registration_code,
      participantName: row.participant_name,
      email: row.email,
      phone: row.phone,
      eventId: row.event_id,
      eventName: ev?.name ?? "Event",
      eventSlug: ev?.slug ?? "",
      eventTimezone: tz,
      ticketCategoryId: row.ticket_category_id,
      ticketCategoryName: ticketNameMap.get(row.ticket_category_id) ?? "Pass",
      status: row.status as RegistrationStatus,
      createdAt: row.created_at,
      registeredAtLabel: formatRegistrationTimestamp(row.created_at, timezoneContext),
    };
  });

  return {
    ok: true,
    data: {
      scope: "organization",
      organizationName,
      timezoneContext,
      eventHeader: null,
      orgSummary,
      eventAnalytics: null,
      participants,
      filteredTotalCount,
      currentPage: params.page,
      totalPages,
      pageSize: PARTICIPANTS_PAGE_SIZE,
      eventOptions,
      ticketOptions,
    },
  };
}

/**
 * Loads event-specific analytics (ticket breakdown, capacity snapshot) and
 * database-filtered paginated participant list.
 */
export async function getEventParticipantsWorkspaceData(
  eventId: string,
  params: ParsedParticipantQueryParams
): Promise<ParticipantsWorkspaceResult> {
  if (!UUID_REGEX.test(eventId)) {
    return { ok: false, kind: "not_found" };
  }

  const orgResolution = await requireActiveOrgForParticipants();
  if (!orgResolution.ok) {
    return orgResolution;
  }

  const { supabase, organizationId, organizationName } = orgResolution;

  const { data: eventRowRaw, error: eventError } = await supabase
    .from("events")
    .select(
      "id, organization_id, name, slug, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, status, registration_open, max_capacity, registration_start_at, registration_end_at"
    )
    .eq("id", eventId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (eventError) {
    return { ok: false, kind: "database_error" };
  }

  if (!eventRowRaw) {
    return { ok: false, kind: "not_found" };
  }

  const eventRow = eventRowRaw as DbOwnedEventSummary;
  const eventTimezone = resolveSafeEventTimeZone(eventRow.timezone);

  const { data: catRowsRaw, error: catsError } = await supabase
    .from("ticket_categories")
    .select(
      "id, event_id, name, description, quantity, sort_order, is_active, registration_start_at, registration_end_at"
    )
    .eq("event_id", eventRow.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (catsError) {
    return { ok: false, kind: "database_error" };
  }

  const catRows = catRowsRaw ?? [];
  const ticketNameMap = new Map(catRows.map((c) => [c.id, c.name]));

  const ticketOptions: ParticipantFilterOption[] = [
    { value: "all", label: "All Ticket Categories" },
    ...catRows.map((c) => ({
      value: c.id,
      label: c.is_active ? c.name : `${c.name} (Inactive)`,
    })),
  ];

  const ticketBelongsScope =
    params.ticketCategoryId === "all" ||
    ticketNameMap.has(params.ticketCategoryId);

  const { startUtcIso, endExclusiveUtcIso } = computeParticipantDateBoundsUtc({
    startDate: params.startDate,
    endDate: params.endDate,
    timeZone: eventTimezone,
  });

  const searchOrFilter = buildParticipantSearchOrFilter(params.search);

  const filterConfig = {
    scopedEventIds: [eventRow.id],
    ticketCategoryId: params.ticketCategoryId,
    status: params.status,
    searchOrFilter,
    startUtcIso,
    endExclusiveUtcIso,
    ticketBelongsScope,
  };

  const trendCutoffIso = new Date(Date.now() - 16 * 86_400_000).toISOString();

  // Event-level summary counts + filtered count + 14-day trend + per-category exact counts
  const [
    totalRes,
    occupiedRes,
    confirmedRes,
    cancelledRes,
    filteredCountRes,
    recentTimestampsRes,
    categoryCounts,
  ] = await Promise.all([
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventRow.id),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventRow.id)
      .neq("status", "cancelled"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventRow.id)
      .eq("status", "confirmed"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventRow.id)
      .eq("status", "cancelled"),
    applyRegistrationFilters(
      supabase.from("registrations").select("id", { count: "exact", head: true }),
      filterConfig
    ),
    supabase
      .from("registrations")
      .select("created_at")
      .eq("event_id", eventRow.id)
      .neq("status", "cancelled")
      .gte("created_at", trendCutoffIso)
      .order("created_at", { ascending: true })
      .limit(5000),
    mapWithConcurrency(catRows, CONCURRENCY_LIMIT, async (cat) => {
      const [occRes, confRes, cancRes] = await Promise.all([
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
          .eq("ticket_category_id", cat.id)
          .eq("status", "confirmed"),
        supabase
          .from("registrations")
          .select("id", { count: "exact", head: true })
          .eq("event_id", eventRow.id)
          .eq("ticket_category_id", cat.id)
          .eq("status", "cancelled"),
      ]);
      return {
        categoryId: cat.id,
        occupied: occRes.count,
        confirmed: confRes.count,
        cancelled: cancRes.count,
        error: occRes.error || confRes.error || cancRes.error,
      };
    }),
  ]);

  if (
    totalRes.error ||
    occupiedRes.error ||
    confirmedRes.error ||
    cancelledRes.error ||
    filteredCountRes.error ||
    recentTimestampsRes.error ||
    categoryCounts.some((c) => Boolean(c.error) || c.occupied === null)
  ) {
    return { ok: false, kind: "database_error" };
  }

  const catCountMap = new Map(categoryCounts.map((c) => [c.categoryId, c]));
  const now = new Date();
  const occupiedRegistrations = occupiedRes.count ?? 0;

  const ticketRecords: TicketCategoryRecord[] = catRows.map((cat) => {
    const counts = catCountMap.get(cat.id);
    const occupied = counts?.occupied ?? 0;
    const cancelled = counts?.cancelled ?? 0;
    return {
      id: cat.id,
      eventId: cat.event_id,
      name: cat.name,
      description: cat.description ?? "",
      quantity: cat.quantity,
      sortOrder: cat.sort_order,
      isActive: Boolean(cat.is_active),
      registrationStartAt: cat.registration_start_at,
      registrationEndAt: cat.registration_end_at,
      activeRegistrations: occupied,
      totalRegistrations: occupied + cancelled,
    };
  });

  const capacitySnapshot = getEventCapacitySnapshot(
    {
      id: eventRow.id,
      status: eventRow.status as EventLifecycleStatus,
      registrationOpen: Boolean(eventRow.registration_open),
      timezone: eventTimezone,
      registrationStartAt: eventRow.registration_start_at,
      registrationEndAt: eventRow.registration_end_at,
      maxCapacity: eventRow.max_capacity,
      nonCancelledRegistrations: occupiedRegistrations,
    },
    ticketRecords,
    now
  );

  const ticketBreakdown: TicketCategoryAnalyticsRow[] = ticketRecords.map((rec) => {
    const counts = catCountMap.get(rec.id);
    const confirmedCount = counts?.confirmed ?? 0;
    const cancelledCount = counts?.cancelled ?? 0;
    const occupiedCount = rec.activeRegistrations;
    const avail = getTicketCategoryAvailability(rec, capacitySnapshot, {
      requirePublishedAndOpen: false,
      now,
    });
    const occupancyPercent =
      rec.quantity > 0
        ? Math.min(100, Math.round((occupiedCount / rec.quantity) * 100))
        : 0;

    return {
      categoryId: rec.id,
      name: rec.name,
      isActive: rec.isActive,
      allocatedQuantity: rec.quantity,
      confirmedCount,
      occupiedCount,
      cancelledCount,
      remainingQuantity: avail.remainingSeats,
      occupancyPercent,
    };
  });

  const windowLabel =
    capacitySnapshot.windowStatus === "not_started"
      ? "Not Started"
      : capacitySnapshot.windowStatus === "closed"
        ? "Window Closed"
        : "Window Open";

  const { dateLabel, timeLabel } = formatEventDateRange(
    eventRow.start_at,
    eventRow.end_at,
    eventTimezone
  );

  const eventHeader: EventSummaryHeaderContext = {
    id: eventRow.id,
    name: eventRow.name,
    slug: eventRow.slug,
    category: eventRow.category,
    status: eventRow.status as EventLifecycleStatus,
    registrationOpen: Boolean(eventRow.registration_open),
    startAt: eventRow.start_at,
    endAt: eventRow.end_at,
    timezone: eventTimezone,
    dateLabel,
    timeLabel,
    eventMode: eventRow.event_mode === "online" ? "online" : "offline",
    venueLabel: formatEventVenueLabel({
      eventMode: eventRow.event_mode === "online" ? "online" : "offline",
      venueName: eventRow.venue_name,
      venueAddress: eventRow.venue_address,
    }),
    maxCapacity: eventRow.max_capacity,
    totalRegistrations: totalRes.count ?? 0,
    nonCancelledRegistrations: occupiedRegistrations,
  };

  const dailyTrend = buildDailyRegistrationTrend(
    (recentTimestampsRes.data ?? []).map((row) => row.created_at),
    { windowDays: 14, timeZone: eventTimezone, now }
  );

  const eventAnalytics: EventParticipantsAnalytics = {
    totalRegistrations: totalRes.count ?? 0,
    occupiedRegistrations,
    confirmedRegistrations: confirmedRes.count ?? 0,
    cancelledRegistrations: cancelledRes.count ?? 0,
    maxCapacity: eventRow.max_capacity,
    remainingSeats: capacitySnapshot.remainingCapacity,
    activeTicketCount: ticketRecords.filter((t) => t.isActive).length,
    totalTicketCount: ticketRecords.length,
    windowStatus: capacitySnapshot.windowStatus,
    windowLabel,
    registrationOpen: Boolean(eventRow.registration_open),
    ticketBreakdown,
    dailyTrend,
  };

  const filteredTotalCount = filteredCountRes.count ?? 0;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredTotalCount / PARTICIPANTS_PAGE_SIZE)
  );

  if (params.page > totalPages && filteredTotalCount > 0) {
    return {
      ok: true,
      data: {
        scope: "event",
        organizationName,
        timezoneContext: eventTimezone,
        eventHeader,
        orgSummary: null,
        eventAnalytics,
        participants: [],
        filteredTotalCount,
        currentPage: totalPages,
        totalPages,
        pageSize: PARTICIPANTS_PAGE_SIZE,
        redirectPage: totalPages,
        eventOptions: [],
        ticketOptions,
      },
    };
  }

  if (filteredTotalCount === 0) {
    return {
      ok: true,
      data: {
        scope: "event",
        organizationName,
        timezoneContext: eventTimezone,
        eventHeader,
        orgSummary: null,
        eventAnalytics,
        participants: [],
        filteredTotalCount: 0,
        currentPage: 1,
        totalPages: 1,
        pageSize: PARTICIPANTS_PAGE_SIZE,
        eventOptions: [],
        ticketOptions,
      },
    };
  }

  const from = (params.page - 1) * PARTICIPANTS_PAGE_SIZE;
  const to = from + PARTICIPANTS_PAGE_SIZE - 1;

  const listQuery = applyRegistrationSort(
    applyRegistrationFilters(
      supabase
        .from("registrations")
        .select(
          "id, event_id, ticket_category_id, registration_code, participant_name, email, phone, status, created_at"
        ),
      filterConfig
    ),
    params.sort
  ).range(from, to);

  const { data: rowsRaw, error: listError } = await listQuery;
  if (listError) {
    return { ok: false, kind: "database_error" };
  }

  const participants: ParticipantListItem[] = (
    (rowsRaw ?? []) as DbRegistrationRow[]
  ).map((row) => ({
    id: row.id,
    registrationCode: row.registration_code,
    participantName: row.participant_name,
    email: row.email,
    phone: row.phone,
    eventId: row.event_id,
    eventName: eventRow.name,
    eventSlug: eventRow.slug,
    eventTimezone,
    ticketCategoryId: row.ticket_category_id,
    ticketCategoryName: ticketNameMap.get(row.ticket_category_id) ?? "Pass",
    status: row.status as RegistrationStatus,
    createdAt: row.created_at,
    registeredAtLabel: formatRegistrationTimestamp(row.created_at, eventTimezone),
  }));

  return {
    ok: true,
    data: {
      scope: "event",
      organizationName,
      timezoneContext: eventTimezone,
      eventHeader,
      orgSummary: null,
      eventAnalytics,
      participants,
      filteredTotalCount,
      currentPage: params.page,
      totalPages,
      pageSize: PARTICIPANTS_PAGE_SIZE,
      eventOptions: [],
      ticketOptions,
    },
  };
}

/**
 * Fetches full historical details, dynamic answer snapshots, and email delivery
 * status for a single registration belonging strictly to the authenticated active org.
 * Never returns `confirmation_token`, `idempotency_key`, or raw error strings.
 */
export async function getParticipantDetailById(input: {
  registrationId: string;
  scopedEventId?: string;
}): Promise<ParticipantDetailResult> {
  if (!UUID_REGEX.test(input.registrationId)) {
    return { ok: false, kind: "not_found", error: "Participant not found." };
  }
  if (input.scopedEventId && !UUID_REGEX.test(input.scopedEventId)) {
    return { ok: false, kind: "not_found", error: "Event not found." };
  }

  const orgResolution = await requireActiveOrgForParticipants();
  if (!orgResolution.ok) {
    return {
      ok: false,
      kind: orgResolution.kind,
      error: "Authentication or active organization access required.",
    };
  }

  const { supabase, organizationId } = orgResolution;

  let regQuery = supabase
    .from("registrations")
    .select(
      "id, event_id, ticket_category_id, registration_code, participant_name, email, phone, status, created_at"
    )
    .eq("id", input.registrationId);

  if (input.scopedEventId) {
    regQuery = regQuery.eq("event_id", input.scopedEventId);
  }

  const { data: regRowRaw, error: regError } = await regQuery.maybeSingle();

  if (regError) {
    return {
      ok: false,
      kind: "database_error",
      error: "Unable to load participant details right now.",
    };
  }

  if (!regRowRaw) {
    return { ok: false, kind: "not_found", error: "Participant record not found." };
  }

  const regRow = regRowRaw as DbRegistrationRow;

  const [eventRes, ticketRes, answersRes, emailRes] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, organization_id, name, slug, start_at, end_at, timezone, event_mode, venue_name"
      )
      .eq("id", regRow.event_id)
      .eq("organization_id", organizationId)
      .maybeSingle(),
    supabase
      .from("ticket_categories")
      .select("id, name, quantity")
      .eq("id", regRow.ticket_category_id)
      .eq("event_id", regRow.event_id)
      .maybeSingle(),
    supabase
      .from("registration_answers")
      .select(
        "id, registration_field_id, field_key, field_label, field_type, answer"
      )
      .eq("registration_id", regRow.id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
    supabase
      .from("registration_email_deliveries")
      .select("status, sent_at, attempts")
      .eq("registration_id", regRow.id)
      .maybeSingle(),
  ]);

  if (eventRes.error || ticketRes.error || answersRes.error) {
    return {
      ok: false,
      kind: "database_error",
      error: "Unable to load participant details right now.",
    };
  }

  if (!eventRes.data) {
    return {
      ok: false,
      kind: "not_found",
      error: "Participant record not found for your organization.",
    };
  }

  const ev = eventRes.data;
  const tz = resolveSafeEventTimeZone(ev.timezone);
  const { dateLabel, timeLabel } = formatEventDateRange(ev.start_at, ev.end_at, tz);

  const answers: ParticipantAnswerSnapshot[] = (answersRes.data ?? []).map(
    (ans) => ({
      id: ans.id,
      registrationFieldId: ans.registration_field_id,
      fieldKey: ans.field_key,
      fieldLabel: ans.field_label,
      fieldType: ans.field_type as RegistrationFieldType,
      answer: ans.answer,
    })
  );

  // Gracefully tolerate email table missing prior to migration 000600 application
  const emailData = emailRes.error ? null : emailRes.data;

  return {
    ok: true,
    participant: {
      id: regRow.id,
      registrationCode: regRow.registration_code,
      participantName: regRow.participant_name,
      email: regRow.email,
      phone: regRow.phone,
      eventId: ev.id,
      eventName: ev.name,
      eventSlug: ev.slug,
      eventTimezone: tz,
      ticketCategoryId: regRow.ticket_category_id,
      ticketCategoryName: ticketRes.data?.name ?? "Pass",
      status: regRow.status as RegistrationStatus,
      createdAt: regRow.created_at,
      registeredAtLabel: formatRegistrationTimestamp(regRow.created_at, tz),
      eventDateLabel: dateLabel,
      eventTimeLabel: timeLabel,
      eventMode: ev.event_mode === "online" ? "online" : "offline",
      venueName: ev.venue_name,
      ticketQuantity: ticketRes.data?.quantity ?? 0,
      emailDeliveryStatus:
        (emailData?.status as ParticipantDetailRecord["emailDeliveryStatus"]) ??
        "pending",
      emailSentAt: emailData?.sent_at ?? null,
      emailAttempts: emailData?.attempts ?? 0,
      answers,
    },
  };
}

/**
 * Fetches bounded, organization-isolated participant rows & snapshot answers for
 * server-side CSV export matching all active search/date/status/ticket filters.
 * Never silently truncates above MAX_CSV_EXPORT_ROWS.
 */
export async function queryParticipantsForCsvExport(input: {
  scope: "organization" | "event";
  eventId?: string;
  params: ParsedParticipantQueryParams;
}): Promise<ParticipantsCsvExportQueryResult> {
  const orgResolution = await requireActiveOrgForParticipants();
  if (!orgResolution.ok) {
    return {
      ok: false,
      kind: orgResolution.kind,
      error: "Authentication and active organization access required to export participants.",
    };
  }

  const { supabase, organizationId, organizationName } = orgResolution;

  const { data: ownedEventsRaw, error: eventsError } = await supabase
    .from("events")
    .select("id, name, slug, timezone")
    .eq("organization_id", organizationId);

  if (eventsError) {
    return {
      ok: false,
      kind: "database_error",
      error: "Unable to query organization events for export.",
    };
  }

  const ownedEvents = ownedEventsRaw ?? [];
  const eventMap = new Map(ownedEvents.map((ev) => [ev.id, ev]));

  let scopedEventIds: string[];
  let timezoneLabel = "UTC";
  let filenameSlug = organizationName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "niprix-organization";

  if (input.scope === "event") {
    if (!input.eventId || !eventMap.has(input.eventId)) {
      return {
        ok: false,
        kind: "not_found",
        error: "Event not found for your organization.",
      };
    }
    const target = eventMap.get(input.eventId)!;
    scopedEventIds = [target.id];
    timezoneLabel = resolveSafeEventTimeZone(target.timezone);
    filenameSlug = target.slug;
  } else {
    if (ownedEvents.length === 0) {
      return { ok: true, rows: [], timezoneLabel: "UTC", filenameSlug };
    }
    if (input.params.eventId !== "all") {
      if (!eventMap.has(input.params.eventId)) {
        return {
          ok: false,
          kind: "not_found",
          error: "Selected event does not belong to your organization.",
        };
      }
      const target = eventMap.get(input.params.eventId)!;
      scopedEventIds = [target.id];
      timezoneLabel = resolveSafeEventTimeZone(target.timezone);
      filenameSlug = target.slug;
    } else {
      scopedEventIds = ownedEvents.map((e) => e.id);
    }
  }

  const { data: catRowsRaw, error: catsError } = await supabase
    .from("ticket_categories")
    .select("id, name")
    .in("event_id", scopedEventIds);

  if (catsError) {
    return {
      ok: false,
      kind: "database_error",
      error: "Unable to load ticket categories for export.",
    };
  }

  const ticketNameMap = new Map((catRowsRaw ?? []).map((c) => [c.id, c.name]));
  const ticketBelongsScope =
    input.params.ticketCategoryId === "all" ||
    ticketNameMap.has(input.params.ticketCategoryId);

  const { startUtcIso, endExclusiveUtcIso } = computeParticipantDateBoundsUtc({
    startDate: input.params.startDate,
    endDate: input.params.endDate,
    timeZone: timezoneLabel,
  });

  const searchOrFilter = buildParticipantSearchOrFilter(input.params.search);

  const filterConfig = {
    scopedEventIds,
    ticketCategoryId: input.params.ticketCategoryId,
    status: input.params.status,
    searchOrFilter,
    startUtcIso,
    endExclusiveUtcIso,
    ticketBelongsScope,
  };

  const countRes = await applyRegistrationFilters(
    supabase.from("registrations").select("id", { count: "exact", head: true }),
    filterConfig
  );

  if (countRes.error) {
    return {
      ok: false,
      kind: "database_error",
      error: "Unable to count matching registrations for export.",
    };
  }

  const totalCount = countRes.count ?? 0;
  if (totalCount > MAX_CSV_EXPORT_ROWS) {
    return {
      ok: false,
      kind: "export_limit_exceeded",
      totalCount,
      maxRows: MAX_CSV_EXPORT_ROWS,
      error: `Matching dataset (${totalCount.toLocaleString()} registrations) exceeds the ${MAX_CSV_EXPORT_ROWS.toLocaleString()}-row per-export limit. Narrow your date, status, or event filters and retry.`,
    };
  }

  if (totalCount === 0) {
    return { ok: true, rows: [], timezoneLabel, filenameSlug };
  }

  const exportRows: ExportParticipantRow[] = [];

  // Bounded chunked database reads preserving exact sort order & answer joins
  for (let offset = 0; offset < totalCount; offset += CSV_EXPORT_BATCH_SIZE) {
    const end = Math.min(totalCount - 1, offset + CSV_EXPORT_BATCH_SIZE - 1);
    const batchRes = await applyRegistrationSort(
      applyRegistrationFilters(
        supabase
          .from("registrations")
          .select(
            "id, event_id, ticket_category_id, registration_code, participant_name, email, phone, status, created_at"
          ),
        filterConfig
      ),
      input.params.sort
    ).range(offset, end);

    if (batchRes.error) {
      return {
        ok: false,
        kind: "database_error",
        error: "Unable to stream participant records for export.",
      };
    }

    const batchRegs = (batchRes.data ?? []) as DbRegistrationRow[];
    if (batchRegs.length === 0) break;

    const regIds = batchRegs.map((r) => r.id);
    const { data: answersRaw, error: answersErr } = await supabase
      .from("registration_answers")
      .select("registration_id, field_key, field_label, field_type, answer")
      .in("registration_id", regIds)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });

    if (answersErr) {
      return {
        ok: false,
        kind: "database_error",
        error: "Unable to retrieve registration answer snapshots for export.",
      };
    }

    const answersByRegId = new Map<string, ExportParticipantRow["answers"]>();
    for (const ans of answersRaw ?? []) {
      const list = answersByRegId.get(ans.registration_id) ?? [];
      list.push({
        fieldKey: ans.field_key,
        fieldLabel: ans.field_label,
        fieldType: ans.field_type as RegistrationFieldType,
        answer: ans.answer,
      });
      answersByRegId.set(ans.registration_id, list);
    }

    for (const reg of batchRegs) {
      const ev = eventMap.get(reg.event_id);
      exportRows.push({
        registrationCode: reg.registration_code,
        participantName: reg.participant_name,
        email: reg.email,
        phone: reg.phone,
        eventName: ev?.name ?? "Event",
        ticketCategoryName: ticketNameMap.get(reg.ticket_category_id) ?? "Pass",
        status: reg.status as RegistrationStatus,
        registeredAtIso: reg.created_at,
        registeredAtFormatted: formatRegistrationTimestamp(
          reg.created_at,
          timezoneLabel
        ),
        answers: answersByRegId.get(reg.id) ?? [],
      });
    }
  }

  return {
    ok: true,
    rows: exportRows,
    timezoneLabel,
    filenameSlug,
  };
}
