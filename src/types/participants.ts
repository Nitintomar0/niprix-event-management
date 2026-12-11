import type { RegistrationStatus } from "@/types/dashboard";
import type { RegistrationFieldType } from "@/types/registration-form";
import type { RegistrationTrendSummary } from "@/lib/dashboard/trends";
import type {
  EventLifecycleStatus,
  RegistrationWindowStatus,
} from "@/types/tickets";

export type ParticipantStatusFilter = "all" | RegistrationStatus;
export type ParticipantSortOption =
  | "newest"
  | "oldest"
  | "name_asc"
  | "code_asc";

export interface ParsedParticipantQueryParams {
  page: number;
  search: string;
  eventId: string; // "all" or event UUID
  ticketCategoryId: string; // "all" or ticket UUID
  status: ParticipantStatusFilter;
  startDate: string; // "" or YYYY-MM-DD
  endDate: string; // "" or YYYY-MM-DD
  sort: ParticipantSortOption;
  hadInvalidPage: boolean;
}

export interface ParticipantFilterOption {
  value: string;
  label: string;
}

export interface ParticipantAnswerSnapshot {
  id: string;
  registrationFieldId: string | null;
  fieldKey: string;
  fieldLabel: string;
  fieldType: RegistrationFieldType;
  answer: unknown;
}

export interface ParticipantListItem {
  id: string;
  registrationCode: string;
  participantName: string;
  email: string;
  phone: string | null;
  eventId: string;
  eventName: string;
  eventSlug: string;
  eventTimezone: string;
  ticketCategoryId: string;
  ticketCategoryName: string;
  status: RegistrationStatus;
  createdAt: string;
  registeredAtLabel: string;
}

export interface ParticipantDetailRecord extends ParticipantListItem {
  eventDateLabel: string;
  eventTimeLabel: string;
  eventMode: "online" | "offline";
  venueName: string | null;
  ticketQuantity: number;
  emailDeliveryStatus: "pending" | "sent" | "failed" | "not_configured";
  emailSentAt: string | null;
  emailAttempts: number;
  answers: ParticipantAnswerSnapshot[];
}

export interface OrganizationParticipantsSummary {
  totalRegistrations: number; // All statuses
  occupiedRegistrations: number; // Non-cancelled (pending + confirmed + checked_in + waitlisted)
  confirmedRegistrations: number; // Explicitly confirmed
  cancelledRegistrations: number;
  activePublishedEvents: number; // Published events whose end_at >= now
  filteredCount: number;
}

export interface TicketCategoryAnalyticsRow {
  categoryId: string;
  name: string;
  isActive: boolean;
  allocatedQuantity: number;
  confirmedCount: number;
  occupiedCount: number; // Non-cancelled
  cancelledCount: number;
  remainingQuantity: number;
  occupancyPercent: number;
}

export interface EventParticipantsAnalytics {
  totalRegistrations: number; // All statuses
  occupiedRegistrations: number; // Non-cancelled
  confirmedRegistrations: number;
  cancelledRegistrations: number;
  maxCapacity: number;
  remainingSeats: number;
  activeTicketCount: number;
  totalTicketCount: number;
  windowStatus: RegistrationWindowStatus;
  windowLabel: string;
  registrationOpen: boolean;
  ticketBreakdown: TicketCategoryAnalyticsRow[];
  dailyTrend: RegistrationTrendSummary;
}

export interface EventSummaryHeaderContext {
  id: string;
  name: string;
  slug: string;
  category: string;
  status: EventLifecycleStatus;
  registrationOpen: boolean;
  startAt: string;
  endAt: string;
  timezone: string;
  dateLabel: string;
  timeLabel: string;
  eventMode: "online" | "offline";
  venueLabel: string;
  maxCapacity: number;
  totalRegistrations: number;
  nonCancelledRegistrations: number;
}

export interface ParticipantsWorkspacePayload {
  scope: "organization" | "event";
  organizationName: string;
  timezoneContext: string;
  eventHeader: EventSummaryHeaderContext | null;
  orgSummary: OrganizationParticipantsSummary | null;
  eventAnalytics: EventParticipantsAnalytics | null;
  participants: ParticipantListItem[];
  filteredTotalCount: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  redirectPage?: number;
  eventOptions: ParticipantFilterOption[];
  ticketOptions: ParticipantFilterOption[];
}
