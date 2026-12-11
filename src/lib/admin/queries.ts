import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isMissingRelationOrFunctionError } from "@/lib/supabase/schema-compat";
import { buildDailyRegistrationTrend } from "@/lib/dashboard/trends";
import type {
  AdminAuditLogItem,
  AdminEventListItem,
  AdminEventModerationLogItem,
  AdminEventReportItem,
  AdminOrganizationDetailData,
  AdminOrganizationListItem,
  PlatformAdminContextUser,
  PlatformAdminGuardResult,
  PlatformAdminOverviewData,
} from "@/types/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function requirePlatformAdminContext(): Promise<
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createClient>>;
      admin: PlatformAdminContextUser;
    }
  | Exclude<PlatformAdminGuardResult, { ok: true }>
> {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, kind: "unauthenticated" };
  }

  const { data: adminRow, error: adminError } = await supabase
    .from("platform_admins")
    .select("user_id, email, role, is_active")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (adminError) {
    if (isMissingRelationOrFunctionError(adminError)) {
      return {
        ok: false,
        kind: "migration_required",
        email: user.email ?? "",
      };
    }
    return { ok: false, kind: "database_error" };
  }

  if (!adminRow || !adminRow.is_active) {
    return {
      ok: false,
      kind: "forbidden",
      email: user.email ?? "",
    };
  }

  return {
    ok: true,
    supabase,
    admin: {
      userId: adminRow.user_id,
      email: adminRow.email || user.email || "",
      role: adminRow.role === "super_admin" ? "super_admin" : "admin",
    },
  };
}

export async function getPlatformAdminOverview(): Promise<
  | { ok: true; admin: PlatformAdminContextUser; data: PlatformAdminOverviewData }
  | Exclude<PlatformAdminGuardResult, { ok: true }>
> {
  const ctx = await requirePlatformAdminContext();
  if (!ctx.ok) return ctx;

  const { supabase, admin } = ctx;
  const trendCutoff = new Date(Date.now() - 16 * 86_400_000).toISOString();

  const [
    orgsRes,
    eventsRes,
    regCountRes,
    regTrendRes,
    openReportsCountRes,
    recentReportsRes,
    recentAuditRes,
  ] = await Promise.all([
    supabase.from("organizations").select("id, organization_name, status"),
    supabase
      .from("events")
      .select("id, organization_id, name, slug, status, moderation_status"),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true }),
    supabase
      .from("registrations")
      .select("created_at")
      .neq("status", "cancelled")
      .gte("created_at", trendCutoff)
      .order("created_at", { ascending: true })
      .limit(5000),
    supabase
      .from("event_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabase
      .from("event_reports")
      .select(
        "id, event_id, reason, description, status, moderation_notes, reviewed_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("admin_audit_logs")
      .select(
        "id, actor_email, action, target_type, target_id, reason, metadata, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const possibleErr =
    orgsRes.error ||
    eventsRes.error ||
    regCountRes.error ||
    regTrendRes.error ||
    openReportsCountRes.error ||
    recentReportsRes.error ||
    recentAuditRes.error;

  if (possibleErr) {
    if (isMissingRelationOrFunctionError(possibleErr)) {
      return { ok: false, kind: "migration_required", email: admin.email };
    }
    return { ok: false, kind: "database_error" };
  }

  const orgRows = orgsRes.data ?? [];
  const eventRows = eventsRes.data ?? [];
  const orgNameMap = new Map(orgRows.map((o) => [o.id, o.organization_name]));
  const eventMap = new Map(eventRows.map((e) => [e.id, e]));

  const recentReports: AdminEventReportItem[] = (
    recentReportsRes.data ?? []
  ).map((rep) => {
    const ev = eventMap.get(rep.event_id);
    const orgName = ev ? orgNameMap.get(ev.organization_id) ?? "Organization" : "Organization";
    return {
      id: rep.id,
      eventId: rep.event_id,
      eventName: ev?.name ?? "Event",
      eventSlug: ev?.slug ?? "",
      eventModerationStatus:
        ev?.moderation_status === "taken_down" ? "taken_down" : "approved",
      organizationName: orgName,
      reason: rep.reason,
      description: rep.description ?? null,
      status: rep.status as AdminEventReportItem["status"],
      moderationNotes: rep.moderation_notes ?? null,
      reviewedAt: rep.reviewed_at ?? null,
      createdAt: rep.created_at,
    };
  });

  const recentAuditLogs: AdminAuditLogItem[] = (recentAuditRes.data ?? []).map(
    (log) => ({
      id: log.id,
      actorEmail: log.actor_email,
      action: log.action,
      targetType: log.target_type as AdminAuditLogItem["targetType"],
      targetId: log.target_id,
      reason: log.reason ?? null,
      metadata:
        log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata)
          ? (log.metadata as Record<string, unknown>)
          : {},
      createdAt: log.created_at,
    })
  );

  const registrationTrend = buildDailyRegistrationTrend(
    (regTrendRes.data ?? []).map((r) => r.created_at),
    { windowDays: 14, timeZone: "UTC" }
  );

  return {
    ok: true,
    admin,
    data: {
      metrics: {
        totalOrganizations: orgRows.length,
        activeOrganizations: orgRows.filter((o) => o.status === "active").length,
        suspendedOrganizations: orgRows.filter((o) => o.status === "suspended")
          .length,
        totalEvents: eventRows.length,
        publishedEvents: eventRows.filter(
          (e) => e.status === "published" && e.moderation_status !== "taken_down"
        ).length,
        takenDownEvents: eventRows.filter(
          (e) => e.moderation_status === "taken_down"
        ).length,
        totalRegistrations: regCountRes.count ?? 0,
        openReports: openReportsCountRes.count ?? 0,
      },
      registrationTrend,
      recentReports,
      recentAuditLogs,
    },
  };
}

export async function getPlatformAdminOrganizations(filters: {
  search?: string;
  status?: string;
}): Promise<
  | {
      ok: true;
      admin: PlatformAdminContextUser;
      organizations: AdminOrganizationListItem[];
    }
  | Exclude<PlatformAdminGuardResult, { ok: true }>
> {
  const ctx = await requirePlatformAdminContext();
  if (!ctx.ok) return ctx;
  const { supabase, admin } = ctx;

  const [orgsRes, eventsRes, regsRes] = await Promise.all([
    supabase
      .from("organizations")
      .select("id, organization_name, email, phone, status, created_at")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("events").select("id, organization_id, status").limit(2000),
    supabase.from("registrations").select("id, event_id").limit(5000),
  ]);

  if (orgsRes.error || eventsRes.error || regsRes.error) {
    return { ok: false, kind: "database_error" };
  }

  const eventCounts = new Map<string, { total: number; published: number }>();
  const eventOrgMap = new Map<string, string>();

  for (const ev of eventsRes.data ?? []) {
    eventOrgMap.set(ev.id, ev.organization_id);
    const curr = eventCounts.get(ev.organization_id) ?? {
      total: 0,
      published: 0,
    };
    curr.total += 1;
    if (ev.status === "published") curr.published += 1;
    eventCounts.set(ev.organization_id, curr);
  }

  const regCounts = new Map<string, number>();
  for (const reg of regsRes.data ?? []) {
    const orgId = eventOrgMap.get(reg.event_id);
    if (orgId) {
      regCounts.set(orgId, (regCounts.get(orgId) ?? 0) + 1);
    }
  }

  const searchNorm = (filters.search ?? "").trim().toLowerCase();
  const statusNorm = (filters.status ?? "all").trim().toLowerCase();

  const organizations: AdminOrganizationListItem[] = (orgsRes.data ?? [])
    .filter((org) => {
      if (
        statusNorm !== "all" &&
        ["active", "inactive", "suspended"].includes(statusNorm) &&
        org.status !== statusNorm
      ) {
        return false;
      }
      if (!searchNorm) return true;
      return (
        org.organization_name.toLowerCase().includes(searchNorm) ||
        org.email.toLowerCase().includes(searchNorm)
      );
    })
    .map((org) => {
      const counts = eventCounts.get(org.id) ?? { total: 0, published: 0 };
      return {
        id: org.id,
        organizationName: org.organization_name,
        email: org.email,
        phone: org.phone ?? null,
        status: org.status as AdminOrganizationListItem["status"],
        createdAt: org.created_at,
        eventCount: counts.total,
        publishedEventCount: counts.published,
        registrationCount: regCounts.get(org.id) ?? 0,
      };
    });

  return { ok: true, admin, organizations };
}

export async function getPlatformAdminOrganizationDetail(
  organizationId: string
): Promise<
  | {
      ok: true;
      admin: PlatformAdminContextUser;
      detail: AdminOrganizationDetailData;
    }
  | { ok: false; kind: "not_found" }
  | Exclude<PlatformAdminGuardResult, { ok: true }>
> {
  if (!UUID_PATTERN.test(organizationId)) {
    return { ok: false, kind: "not_found" };
  }

  const ctx = await requirePlatformAdminContext();
  if (!ctx.ok) return ctx;
  const { supabase, admin } = ctx;

  const [orgRes, eventsRes, historyRes] = await Promise.all([
    supabase
      .from("organizations")
      .select(
        "id, organization_name, email, phone, description, status, created_at"
      )
      .eq("id", organizationId)
      .maybeSingle(),
    supabase
      .from("events")
      .select(
        "id, organization_id, name, slug, category, status, moderation_status, moderation_reason, moderated_at, start_at, timezone, max_capacity"
      )
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("organization_status_history")
      .select("id, previous_status, new_status, reason, created_at")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (orgRes.error || eventsRes.error || historyRes.error) {
    const err = orgRes.error || eventsRes.error || historyRes.error;
    if (isMissingRelationOrFunctionError(err)) {
      return { ok: false, kind: "migration_required", email: admin.email };
    }
    return { ok: false, kind: "database_error" };
  }

  if (!orgRes.data) {
    return { ok: false, kind: "not_found" };
  }

  const eventIds = (eventsRes.data ?? []).map((e) => e.id);
  const regCountByEvent = new Map<string, number>();

  if (eventIds.length > 0) {
    const { data: regRows } = await supabase
      .from("registrations")
      .select("event_id")
      .in("event_id", eventIds)
      .neq("status", "cancelled")
      .limit(5000);
    for (const r of regRows ?? []) {
      regCountByEvent.set(
        r.event_id,
        (regCountByEvent.get(r.event_id) ?? 0) + 1
      );
    }
  }

  const events: AdminEventListItem[] = (eventsRes.data ?? []).map((e) => ({
    id: e.id,
    organizationId: e.organization_id,
    organizationName: orgRes.data!.organization_name,
    name: e.name,
    slug: e.slug,
    category: e.category,
    status: e.status as AdminEventListItem["status"],
    moderationStatus:
      e.moderation_status === "taken_down" ? "taken_down" : "approved",
    moderationReason: e.moderation_reason ?? null,
    moderatedAt: e.moderated_at ?? null,
    startAt: e.start_at,
    timezone: e.timezone,
    maxCapacity: e.max_capacity,
    registrationCount: regCountByEvent.get(e.id) ?? 0,
  }));

  const totalRegs = Array.from(regCountByEvent.values()).reduce(
    (sum, n) => sum + n,
    0
  );

  return {
    ok: true,
    admin,
    detail: {
      organization: {
        id: orgRes.data.id,
        organizationName: orgRes.data.organization_name,
        email: orgRes.data.email,
        phone: orgRes.data.phone ?? null,
        description: orgRes.data.description ?? null,
        status: orgRes.data.status as AdminOrganizationListItem["status"],
        createdAt: orgRes.data.created_at,
        eventCount: events.length,
        publishedEventCount: events.filter((e) => e.status === "published")
          .length,
        registrationCount: totalRegs,
      },
      events,
      statusHistory: (historyRes.data ?? []).map((h) => ({
        id: h.id,
        previousStatus: h.previous_status,
        newStatus: h.new_status,
        reason: h.reason,
        createdAt: h.created_at,
      })),
    },
  };
}

export async function getPlatformAdminEvents(filters: {
  search?: string;
  moderation?: string;
}): Promise<
  | {
      ok: true;
      admin: PlatformAdminContextUser;
      events: AdminEventListItem[];
      recentLogs: AdminEventModerationLogItem[];
    }
  | Exclude<PlatformAdminGuardResult, { ok: true }>
> {
  const ctx = await requirePlatformAdminContext();
  if (!ctx.ok) return ctx;
  const { supabase, admin } = ctx;

  const [orgsRes, eventsRes, regsRes, logsRes] = await Promise.all([
    supabase.from("organizations").select("id, organization_name").limit(1000),
    supabase
      .from("events")
      .select(
        "id, organization_id, name, slug, category, status, moderation_status, moderation_reason, moderated_at, start_at, timezone, max_capacity"
      )
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("registrations")
      .select("event_id")
      .neq("status", "cancelled")
      .limit(5000),
    supabase
      .from("event_moderation_logs")
      .select("id, event_id, action, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const err =
    orgsRes.error || eventsRes.error || regsRes.error || logsRes.error;
  if (err) {
    if (isMissingRelationOrFunctionError(err)) {
      return { ok: false, kind: "migration_required", email: admin.email };
    }
    return { ok: false, kind: "database_error" };
  }

  const orgMap = new Map(
    (orgsRes.data ?? []).map((o) => [o.id, o.organization_name])
  );
  const regMap = new Map<string, number>();
  for (const r of regsRes.data ?? []) {
    regMap.set(r.event_id, (regMap.get(r.event_id) ?? 0) + 1);
  }
  const eventNameMap = new Map(
    (eventsRes.data ?? []).map((e) => [e.id, e.name])
  );

  const searchNorm = (filters.search ?? "").trim().toLowerCase();
  const modNorm = (filters.moderation ?? "all").trim().toLowerCase();

  const events: AdminEventListItem[] = (eventsRes.data ?? [])
    .filter((ev) => {
      const modState =
        ev.moderation_status === "taken_down" ? "taken_down" : "approved";
      if (modNorm !== "all" && modState !== modNorm) return false;
      if (!searchNorm) return true;
      const orgName = (orgMap.get(ev.organization_id) ?? "").toLowerCase();
      return (
        ev.name.toLowerCase().includes(searchNorm) ||
        ev.slug.toLowerCase().includes(searchNorm) ||
        ev.category.toLowerCase().includes(searchNorm) ||
        orgName.includes(searchNorm)
      );
    })
    .map((ev) => ({
      id: ev.id,
      organizationId: ev.organization_id,
      organizationName: orgMap.get(ev.organization_id) ?? "Organization",
      name: ev.name,
      slug: ev.slug,
      category: ev.category,
      status: ev.status as AdminEventListItem["status"],
      moderationStatus:
        ev.moderation_status === "taken_down" ? "taken_down" : "approved",
      moderationReason: ev.moderation_reason ?? null,
      moderatedAt: ev.moderated_at ?? null,
      startAt: ev.start_at,
      timezone: ev.timezone,
      maxCapacity: ev.max_capacity,
      registrationCount: regMap.get(ev.id) ?? 0,
    }));

  const recentLogs: AdminEventModerationLogItem[] = (logsRes.data ?? []).map(
    (l) => ({
      id: l.id,
      eventId: l.event_id,
      eventName: eventNameMap.get(l.event_id) ?? "Event",
      action: l.action === "restore" ? "restore" : "take_down",
      reason: l.reason,
      createdAt: l.created_at,
    })
  );

  return { ok: true, admin, events, recentLogs };
}

export async function getPlatformAdminReports(statusFilter = "all"): Promise<
  | {
      ok: true;
      admin: PlatformAdminContextUser;
      reports: AdminEventReportItem[];
    }
  | Exclude<PlatformAdminGuardResult, { ok: true }>
> {
  const ctx = await requirePlatformAdminContext();
  if (!ctx.ok) return ctx;
  const { supabase, admin } = ctx;

  let reportQuery = supabase
    .from("event_reports")
    .select(
      "id, event_id, reason, description, status, moderation_notes, reviewed_at, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (["open", "reviewed", "resolved", "dismissed"].includes(statusFilter)) {
    reportQuery = reportQuery.eq("status", statusFilter);
  }

  const [reportsRes, eventsRes, orgsRes] = await Promise.all([
    reportQuery,
    supabase
      .from("events")
      .select("id, organization_id, name, slug, moderation_status")
      .limit(2000),
    supabase.from("organizations").select("id, organization_name").limit(1000),
  ]);

  const err = reportsRes.error || eventsRes.error || orgsRes.error;
  if (err) {
    if (isMissingRelationOrFunctionError(err)) {
      return { ok: false, kind: "migration_required", email: admin.email };
    }
    return { ok: false, kind: "database_error" };
  }

  const orgMap = new Map(
    (orgsRes.data ?? []).map((o) => [o.id, o.organization_name])
  );
  const eventMap = new Map((eventsRes.data ?? []).map((e) => [e.id, e]));

  const reports: AdminEventReportItem[] = (reportsRes.data ?? []).map((rep) => {
    const ev = eventMap.get(rep.event_id);
    return {
      id: rep.id,
      eventId: rep.event_id,
      eventName: ev?.name ?? "Event",
      eventSlug: ev?.slug ?? "",
      eventModerationStatus:
        ev?.moderation_status === "taken_down" ? "taken_down" : "approved",
      organizationName: ev
        ? orgMap.get(ev.organization_id) ?? "Organization"
        : "Organization",
      reason: rep.reason,
      description: rep.description ?? null,
      status: rep.status as AdminEventReportItem["status"],
      moderationNotes: rep.moderation_notes ?? null,
      reviewedAt: rep.reviewed_at ?? null,
      createdAt: rep.created_at,
    };
  });

  return { ok: true, admin, reports };
}

export async function getPlatformAdminAuditLogs(): Promise<
  | {
      ok: true;
      admin: PlatformAdminContextUser;
      logs: AdminAuditLogItem[];
    }
  | Exclude<PlatformAdminGuardResult, { ok: true }>
> {
  const ctx = await requirePlatformAdminContext();
  if (!ctx.ok) return ctx;
  const { supabase, admin } = ctx;

  const { data, error } = await supabase
    .from("admin_audit_logs")
    .select(
      "id, actor_email, action, target_type, target_id, reason, metadata, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(250);

  if (error) {
    if (isMissingRelationOrFunctionError(error)) {
      return { ok: false, kind: "migration_required", email: admin.email };
    }
    return { ok: false, kind: "database_error" };
  }

  const logs: AdminAuditLogItem[] = (data ?? []).map((row) => ({
    id: row.id,
    actorEmail: row.actor_email,
    action: row.action,
    targetType: row.target_type as AdminAuditLogItem["targetType"],
    targetId: row.target_id,
    reason: row.reason ?? null,
    metadata:
      row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {},
    createdAt: row.created_at,
  }));

  return { ok: true, admin, logs };
}
