import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  getEventCapacitySnapshot,
  getTicketCategoryAvailability,
} from "@/lib/tickets/capacity";
import { UUID_REGEX } from "@/lib/tickets/validation";
import type {
  EventLifecycleStatus,
  TicketCategoryAvailability,
  TicketCategoryRecord,
  TicketEventContext,
} from "@/types/tickets";

const COUNT_CONCURRENCY = 5;

export type EventTicketsWorkspaceLoadResult =
  | {
      ok: true;
      event: TicketEventContext;
      categories: TicketCategoryRecord[];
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

/**
 * Loads authoritative event capacity, registration window, and ticket category
 * counts for the `/dashboard/events/[eventId]/tickets` workspace.
 */
export async function getEventTicketsWorkspaceData(
  eventId: string
): Promise<EventTicketsWorkspaceLoadResult> {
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
      organizationStatus:
        orgRow.status === "suspended" ? "suspended" : "inactive",
    };
  }

  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select(
      "id, organization_id, name, slug, start_at, end_at, timezone, event_mode, status, registration_open, max_capacity, registration_start_at, registration_end_at"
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

  const [eventRegRes, categoryRowsRes] = await Promise.all([
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventRow.id)
      .neq("status", "cancelled"),
    supabase
      .from("ticket_categories")
      .select(
        "id, event_id, name, description, quantity, sort_order, is_active, registration_start_at, registration_end_at"
      )
      .eq("event_id", eventRow.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (eventRegRes.error || categoryRowsRes.error) {
    return { ok: false, kind: "database_error" };
  }

  const rawCategories = categoryRowsRes.data ?? [];

  const categoryCounts = await mapWithConcurrency(
    rawCategories,
    COUNT_CONCURRENCY,
    async (cat) => {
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
        categoryId: cat.id,
        active: activeRes.count ?? 0,
        total: totalRes.count ?? 0,
        error: activeRes.error || totalRes.error,
      };
    }
  );

  if (categoryCounts.some((res) => Boolean(res.error))) {
    return { ok: false, kind: "database_error" };
  }

  const countMap = new Map<string, { active: number; total: number }>();
  for (const item of categoryCounts) {
    countMap.set(item.categoryId, {
      active: item.active,
      total: item.total,
    });
  }

  const categories: TicketCategoryRecord[] = rawCategories.map((cat) => {
    const counts = countMap.get(cat.id) ?? { active: 0, total: 0 };
    return {
      id: cat.id,
      eventId: cat.event_id,
      name: cat.name,
      description: cat.description ?? "",
      quantity: cat.quantity,
      sortOrder: cat.sort_order,
      isActive: cat.is_active,
      registrationStartAt: cat.registration_start_at,
      registrationEndAt: cat.registration_end_at,
      activeRegistrations: counts.active,
      totalRegistrations: counts.total,
    };
  });

  const eventContext: TicketEventContext = {
    id: eventRow.id,
    organizationId: orgRow.id,
    organizationName: orgRow.organization_name,
    name: eventRow.name,
    slug: eventRow.slug,
    startAt: eventRow.start_at,
    endAt: eventRow.end_at,
    timezone: eventRow.timezone,
    eventMode: eventRow.event_mode as "online" | "offline",
    status: eventRow.status as EventLifecycleStatus,
    registrationOpen: eventRow.registration_open,
    maxCapacity: eventRow.max_capacity,
    registrationStartAt: eventRow.registration_start_at,
    registrationEndAt: eventRow.registration_end_at,
    nonCancelledRegistrations: eventRegRes.count ?? 0,
  };

  return {
    ok: true,
    event: eventContext,
    categories,
  };
}

/**
 * Loads reusable active ticket availability for Part 7 landing page previews
 * and future Parts 10/11 surfaces without auto-creating categories.
 */
export async function getSavedEventTicketPreview(
  supabase: SupabaseClient,
  eventId: string,
  options: { requirePublishedAndOpen?: boolean } = {}
): Promise<TicketCategoryAvailability[]> {
  if (!UUID_REGEX.test(eventId)) return [];

  const [eventRes, eventRegRes, categoriesRes] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, status, registration_open, timezone, registration_start_at, registration_end_at, max_capacity"
      )
      .eq("id", eventId)
      .maybeSingle(),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .neq("status", "cancelled"),
    supabase
      .from("ticket_categories")
      .select(
        "id, event_id, name, description, quantity, sort_order, is_active, registration_start_at, registration_end_at"
      )
      .eq("event_id", eventId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (
    eventRes.error ||
    !eventRes.data ||
    eventRegRes.error ||
    categoriesRes.error
  ) {
    return [];
  }

  const rawCategories = categoriesRes.data ?? [];
  const activeCountRes = await mapWithConcurrency(
    rawCategories,
    COUNT_CONCURRENCY,
    async (cat) => {
      const res = await supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", eventId)
        .eq("ticket_category_id", cat.id)
        .neq("status", "cancelled");
      return { id: cat.id, count: res.count ?? 0, error: res.error };
    }
  );

  if (activeCountRes.some((r) => Boolean(r.error))) {
    return [];
  }

  const countMap = new Map<string, number>();
  for (const r of activeCountRes) {
    countMap.set(r.id, r.count);
  }

  const categories: TicketCategoryRecord[] = rawCategories.map((cat) => ({
    id: cat.id,
    eventId: cat.event_id,
    name: cat.name,
    description: cat.description ?? "",
    quantity: cat.quantity,
    sortOrder: cat.sort_order,
    isActive: cat.is_active,
    registrationStartAt: cat.registration_start_at,
    registrationEndAt: cat.registration_end_at,
    activeRegistrations: countMap.get(cat.id) ?? 0,
    totalRegistrations: countMap.get(cat.id) ?? 0,
  }));

  const snapshot = getEventCapacitySnapshot(
    {
      id: eventRes.data.id,
      status: eventRes.data.status as EventLifecycleStatus,
      registrationOpen: eventRes.data.registration_open,
      timezone: eventRes.data.timezone,
      registrationStartAt: eventRes.data.registration_start_at,
      registrationEndAt: eventRes.data.registration_end_at,
      maxCapacity: eventRes.data.max_capacity,
      nonCancelledRegistrations: eventRegRes.count ?? 0,
    },
    categories
  );

  const requirePublishedAndOpen = options.requirePublishedAndOpen ?? false;

  return categories
    .filter((cat) => cat.isActive)
    .map((cat) =>
      getTicketCategoryAvailability(cat, snapshot, {
        requirePublishedAndOpen,
      })
    );
}
