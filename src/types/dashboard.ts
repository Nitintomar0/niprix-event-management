export type EventStatus = "active" | "upcoming" | "draft" | "completed";

export type RegistrationStatus =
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
  delta: string;
  helper: string;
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
  tracks: number;
  coverTheme: EventCoverTheme;
  category: string;
}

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
