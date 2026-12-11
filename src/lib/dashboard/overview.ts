import { createClient } from "@/lib/supabase/server";
import {
  formatEventDateRange,
  formatEventVenueLabel,
  pickEventCoverTheme,
} from "@/lib/events/formatting";
import { resolveSafeEventTimeZone } from "@/lib/events/validation";
import { buildDailyRegistrationTrend } from "@/lib/dashboard/trends";
import type {
  DashboardEventCardModel,
  LiveDashboardData,
  LiveDashboardResult,
  LiveRecentRegistration,
  RegistrationStatus,
  RegistrationStatusBreakdown,
} from "@/types/dashboard";

interface DbEventRow {
  id: string;
  name: string;
  slug: string;
  category: string;
  start_at: string;
  end_at: string;
  timezone: string;
  event_mode: "online" | "offline";
  venue_name: string | null;
  venue_address: string | null;
  status: "draft" | "published" | "cancelled";
  registration_open: boolean;
  max_capacity: number | null;
}

interface DbRegistrationRow {
  id: string;
  registration_code: string;
  participant_name: string;
  email: string;
  phone: string | null;
  event_id: string;
  ticket_category_id: string;
  status: RegistrationStatus;
  created_at: string;
}

const STATUS_LABELS: Record<RegistrationStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  checked_in: "Checked In",
  waitlisted: "Waitlisted",
  cancelled: "Cancelled",
};

const STATUS_ORDER: RegistrationStatus[] = [
  "pending",
  "confirmed",
  "checked_in",
  "waitlisted",
  "cancelled",
];

function formatRegistrationDate(createdAtIso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(new Date(createdAtIso));
}

function mapEventRowToCardModel(
  row: DbEventRow,
  registrationCount: number,
  timeframe: "upcoming" | "past",
  index: number
): DashboardEventCardModel {
  const { dateLabel, timeLabel } = formatEventDateRange(
    row.start_at,
    row.end_at,
    row.timezone
  );
  const capacity = row.max_capacity;
  const remainingSeats =
    capacity !== null ? Math.max(0, capacity - registrationCount) : undefined;

  return {
    id: row.id,
    title: row.name,
    dateLabel,
    isoDate: row.start_at,
    timeLabel,
    venue: formatEventVenueLabel({
      eventMode: row.event_mode,
      venueName: row.venue_name,
      venueAddress: row.venue_address,
    }),
    status: row.status,
    timeframe,
    registrations: registrationCount,
    capacity,
    remainingSeats,
    modeLabel: row.event_mode === "online" ? "Online" : "In-Person",
    coverTheme: pickEventCoverTheme(index),
    category: row.category,
  };
}

/**
 * Fetches live organization-scoped metrics, upcoming/past events, status
 * breakdown, and recent registrations directly on the server using RLS.
 * Distinguishes database failures explicitly rather than returning zeroes.
 */
export async function getDashboardOverviewData(): Promise<LiveDashboardResult> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, kind: "unauthenticated" };
  }

  const { data: org, error: orgError } = await supabase
    .from("organizations")
    .select("id, organization_name, email, status")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (orgError) {
    return { ok: false, kind: "database_error" };
  }

  if (!org) {
    return { ok: false, kind: "missing_organization" };
  }

  if (org.status !== "active") {
    return { ok: false, kind: "restricted" };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const trendSinceIso = new Date(now.getTime() - 15 * 86_400_000).toISOString();

  const [
    totalEventsRes,
    activeEventsRes,
    upcomingCountRes,
    nonCancelledRegCountRes,
    pendingRegRes,
    confirmedRegRes,
    checkedInRegRes,
    waitlistedRegRes,
    cancelledRegRes,
    upcomingEventsRes,
    pastEventsRes,
    recentRegistrationsRes,
    trendRegistrationsRes,
  ] = await Promise.all([
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org.id),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org.id)
      .eq("status", "published")
      .gte("end_at", nowIso),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org.id)
      .gt("start_at", nowIso)
      .neq("status", "cancelled"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .neq("status", "cancelled"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("status", "confirmed"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("status", "checked_in"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("status", "waitlisted"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("status", "cancelled"),
    supabase
      .from("events")
      .select(
        "id, name, slug, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, status, registration_open, max_capacity"
      )
      .eq("organization_id", org.id)
      .gt("start_at", nowIso)
      .neq("status", "cancelled")
      .order("start_at", { ascending: true })
      .limit(3),
    supabase
      .from("events")
      .select(
        "id, name, slug, category, start_at, end_at, timezone, event_mode, venue_name, venue_address, status, registration_open, max_capacity"
      )
      .eq("organization_id", org.id)
      .lt("end_at", nowIso)
      .neq("status", "cancelled")
      .order("end_at", { ascending: false })
      .limit(3),
    supabase
      .from("registrations")
      .select(
        "id, registration_code, participant_name, email, phone, event_id, ticket_category_id, status, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("registrations")
      .select("created_at")
      .neq("status", "cancelled")
      .gte("created_at", trendSinceIso)
      .order("created_at", { ascending: true })
      .limit(5000),
  ]);

  const anyPrimaryError =
    totalEventsRes.error ||
    activeEventsRes.error ||
    upcomingCountRes.error ||
    nonCancelledRegCountRes.error ||
    pendingRegRes.error ||
    confirmedRegRes.error ||
    checkedInRegRes.error ||
    waitlistedRegRes.error ||
    cancelledRegRes.error ||
    upcomingEventsRes.error ||
    pastEventsRes.error ||
    recentRegistrationsRes.error ||
    trendRegistrationsRes.error;

  if (anyPrimaryError) {
    return { ok: false, kind: "database_error" };
  }

  const upcomingRows = (upcomingEventsRes.data ?? []) as DbEventRow[];
  const pastRows = (pastEventsRes.data ?? []) as DbEventRow[];
  const recentRows = (recentRegistrationsRes.data ?? []) as DbRegistrationRow[];

  const displayedEventIds = Array.from(
    new Set([
      ...upcomingRows.map((row) => row.id),
      ...pastRows.map((row) => row.id),
    ])
  );

  const missingEventIds = Array.from(
    new Set(
      recentRows
        .map((row) => row.event_id)
        .filter((id) => !displayedEventIds.includes(id))
    )
  );

  const ticketCategoryIds = Array.from(
    new Set(recentRows.map((row) => row.ticket_category_id).filter(Boolean))
  );

  // Count non-cancelled registrations only for displayed events, and resolve
  // event/ticket names only for the 6 recent registrations.
  const [eventCountResults, extraEventsRes, ticketCategoriesRes] =
    await Promise.all([
      Promise.all(
        displayedEventIds.map(async (eventId) => {
          const res = await supabase
            .from("registrations")
            .select("id", { count: "exact", head: true })
            .eq("event_id", eventId)
            .neq("status", "cancelled");
          return { eventId, count: res.count ?? 0, error: res.error };
        })
      ),
      missingEventIds.length > 0
        ? supabase
            .from("events")
            .select("id, name")
            .eq("organization_id", org.id)
            .in("id", missingEventIds)
        : Promise.resolve({ data: [] as Array<{ id: string; name: string }>, error: null }),
      ticketCategoryIds.length > 0
        ? supabase
            .from("ticket_categories")
            .select("id, name")
            .in("id", ticketCategoryIds)
        : Promise.resolve({ data: [] as Array<{ id: string; name: string }>, error: null }),
    ]);

  if (
    eventCountResults.some((item) => Boolean(item.error)) ||
    extraEventsRes.error ||
    ticketCategoriesRes.error
  ) {
    return { ok: false, kind: "database_error" };
  }

  const countByEventId = new Map<string, number>();
  for (const item of eventCountResults) {
    countByEventId.set(item.eventId, item.count);
  }

  const eventNameById = new Map<string, string>();
  for (const row of upcomingRows) eventNameById.set(row.id, row.name);
  for (const row of pastRows) eventNameById.set(row.id, row.name);
  for (const row of extraEventsRes.data ?? []) {
    eventNameById.set(row.id, row.name);
  }

  const ticketNameById = new Map<string, string>();
  for (const row of ticketCategoriesRes.data ?? []) {
    ticketNameById.set(row.id, row.name);
  }

  const upcomingEvents = upcomingRows.map((row, idx) =>
    mapEventRowToCardModel(
      row,
      countByEventId.get(row.id) ?? 0,
      "upcoming",
      idx
    )
  );

  const pastEvents = pastRows.map((row, idx) =>
    mapEventRowToCardModel(row, countByEventId.get(row.id) ?? 0, "past", idx + 1)
  );

  const statusCounts: Record<RegistrationStatus, number> = {
    pending: pendingRegRes.count ?? 0,
    confirmed: confirmedRegRes.count ?? 0,
    checked_in: checkedInRegRes.count ?? 0,
    waitlisted: waitlistedRegRes.count ?? 0,
    cancelled: cancelledRegRes.count ?? 0,
  };

  const totalAllRegistrations = STATUS_ORDER.reduce(
    (sum, key) => sum + statusCounts[key],
    0
  );

  const statusBreakdown: RegistrationStatusBreakdown = {
    total: totalAllRegistrations,
    activeTotal: nonCancelledRegCountRes.count ?? 0,
    items: STATUS_ORDER.map((statusKey) => ({
      status: statusKey,
      label: STATUS_LABELS[statusKey],
      count: statusCounts[statusKey],
      percentage:
        totalAllRegistrations > 0
          ? Math.round((statusCounts[statusKey] / totalAllRegistrations) * 100)
          : 0,
    })),
  };

  const recentRegistrations: LiveRecentRegistration[] = recentRows.map(
    (row) => ({
      id: row.id,
      registrationCode: row.registration_code,
      participantName: row.participant_name,
      email: row.email,
      phone: row.phone,
      eventId: row.event_id,
      eventName: eventNameById.get(row.event_id) ?? "Event",
      ticketCategoryId: row.ticket_category_id,
      ticketCategoryName:
        ticketNameById.get(row.ticket_category_id) ?? "Ticket",
      status: row.status,
      createdAt: row.created_at,
      registeredAtLabel: formatRegistrationDate(row.created_at),
    })
  );

  const trendTimezone = resolveSafeEventTimeZone(
    upcomingRows[0]?.timezone ?? "UTC"
  );
  const registrationTrend = buildDailyRegistrationTrend(
    (trendRegistrationsRes.data ?? []).map((row) => String(row.created_at)),
    { windowDays: 14, timeZone: trendTimezone, now }
  );

  const currentDateLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: trendTimezone,
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(now);

  const data: LiveDashboardData = {
    organization: {
      id: org.id,
      organizationName: org.organization_name,
      email: org.email,
      status: org.status as "active" | "inactive" | "suspended",
    },
    currentDateLabel,
    counts: {
      totalEvents: totalEventsRes.count ?? 0,
      activeEvents: activeEventsRes.count ?? 0,
      totalRegistrations: nonCancelledRegCountRes.count ?? 0,
      upcomingEvents: upcomingCountRes.count ?? 0,
    },
    spotlightEvent: upcomingEvents[0] ?? null,
    upcomingEvents,
    pastEvents,
    statusBreakdown,
    registrationTrend,
    recentRegistrations,
  };

  return { ok: true, data };
}
