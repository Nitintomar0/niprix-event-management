import type { RegistrationTrendSummary } from "@/lib/dashboard/trends";

export interface PlatformAdminContextUser {
  userId: string;
  email: string;
  role: "admin" | "super_admin";
}

export type PlatformAdminGuardResult =
  | {
      ok: true;
      admin: PlatformAdminContextUser;
    }
  | {
      ok: false;
      kind:
        | "unauthenticated"
        | "forbidden"
        | "migration_required"
        | "database_error";
      email?: string;
    };

export interface AdminOrganizationListItem {
  id: string;
  organizationName: string;
  email: string;
  phone: string | null;
  status: "active" | "inactive" | "suspended";
  createdAt: string;
  eventCount: number;
  publishedEventCount: number;
  registrationCount: number;
}

export interface AdminOrganizationStatusHistoryItem {
  id: string;
  previousStatus: string;
  newStatus: string;
  reason: string;
  createdAt: string;
}

export interface AdminEventListItem {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  slug: string;
  category: string;
  status: "draft" | "published" | "cancelled";
  moderationStatus: "approved" | "taken_down";
  moderationReason: string | null;
  moderatedAt: string | null;
  startAt: string;
  timezone: string;
  maxCapacity: number;
  registrationCount: number;
}

export interface AdminEventModerationLogItem {
  id: string;
  eventId: string;
  eventName: string;
  action: "take_down" | "restore";
  reason: string;
  createdAt: string;
}

export interface AdminEventReportItem {
  id: string;
  eventId: string;
  eventName: string;
  eventSlug: string;
  eventModerationStatus: "approved" | "taken_down";
  organizationName: string;
  reason: string;
  description: string | null;
  status: "open" | "reviewed" | "resolved" | "dismissed";
  moderationNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AdminAuditLogItem {
  id: string;
  actorEmail: string;
  action: string;
  targetType: "organization" | "event" | "event_report" | "platform";
  targetId: string;
  reason: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PlatformAdminOverviewData {
  metrics: {
    totalOrganizations: number;
    activeOrganizations: number;
    suspendedOrganizations: number;
    totalEvents: number;
    publishedEvents: number;
    takenDownEvents: number;
    totalRegistrations: number;
    openReports: number;
  };
  registrationTrend: RegistrationTrendSummary;
  recentReports: AdminEventReportItem[];
  recentAuditLogs: AdminAuditLogItem[];
}

export interface AdminOrganizationDetailData {
  organization: AdminOrganizationListItem & {
    description: string | null;
  };
  events: AdminEventListItem[];
  statusHistory: AdminOrganizationStatusHistoryItem[];
}
