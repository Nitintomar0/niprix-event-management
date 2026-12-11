export type EventStatus =
  | "active"
  | "upcoming"
  | "draft"
  | "completed"
  | "published"
  | "cancelled";

export type RegistrationStatus =
  | "pending"
  | "confirmed"
  | "checked_in"
  | "waitlisted"
  | "cancelled";

export type TicketCategory =
  | "Executive Pass"
  | "Standard Delegate"
  | "Workshop Only"
  | "Speaker";

export type EventCoverTheme = "navy" | "cobalt" | "slate" | "amber";

export interface DashboardMetric {
  id: string;
  label: string;
  value: string;
  delta?: string;
  helper?: string;
  signal: "navy" | "blue" | "orange";
}

export interface NiprixEvent {
  id: string;
  code: string;
  title: string;
  dateLabel: string;
  isoDate: string;
  timeLabel: string;
  venue: string;
  city: string;
  status: EventStatus;
  timeframe: "upcoming" | "past";
  registrations: number;
  capacity: number;
  remainingSeats?: number;
  tracks: number;
  modeLabel?: string;
  coverTheme: EventCoverTheme;
  category: string;
}

export type DashboardEventCardModel = Omit<
  NiprixEvent,
  "code" | "city" | "tracks" | "capacity"
> & {
  code?: string;
  city?: string;
  tracks?: number;
  capacity: number | null;
};

export interface ParticipantRecord {
  id: string;
  passSerial: string;
  name: string;
  email: string;
  company: string;
  eventId: string;
  eventTitle: string;
  ticketCategory: TicketCategory;
  registeredAt: string;
  status: RegistrationStatus;
}

export interface ActivityPoint {
  label: string;
  registrations: number;
  checkIns: number;
}

export type ActivityRange = "7D" | "30D" | "90D";

export interface OrganizerNotification {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  unread: boolean;
}

export interface OrganizationProfile {
  name: string;
  legalName: string;
  slug: string;
  plan: string;
  region: string;
  timezone: string;
  currency: string;
  primaryEmail: string;
  operationsDesk: string;
  billingEmail: string;
  headquarters: string;
}

export interface RegistrationStatusBreakdownItem {
  status: RegistrationStatus;
  label: string;
  count: number;
  percentage: number;
}

export interface RegistrationStatusBreakdown {
  total: number;
  activeTotal: number;
  items: RegistrationStatusBreakdownItem[];
}

export interface LiveRecentRegistration {
  id: string;
  registrationCode: string;
  participantName: string;
  email: string;
  phone: string | null;
  eventId: string;
  eventName: string;
  ticketCategoryId: string;
  ticketCategoryName: string;
  status: RegistrationStatus;
  createdAt: string;
  registeredAtLabel: string;
}

import type { RegistrationTrendSummary } from "@/lib/dashboard/trends";

export interface LiveDashboardData {
  organization: {
    id: string;
    organizationName: string;
    email: string;
    status: "active" | "inactive" | "suspended";
  };
  currentDateLabel: string;
  counts: {
    totalEvents: number;
    activeEvents: number;
    totalRegistrations: number;
    upcomingEvents: number;
  };
  spotlightEvent: DashboardEventCardModel | null;
  upcomingEvents: DashboardEventCardModel[];
  pastEvents: DashboardEventCardModel[];
  statusBreakdown: RegistrationStatusBreakdown;
  registrationTrend: RegistrationTrendSummary;
  recentRegistrations: LiveRecentRegistration[];
}

export type LiveDashboardResult =
  | { ok: true; data: LiveDashboardData }
  | { ok: false; kind: "unauthenticated" | "missing_organization" | "restricted" | "database_error" };
