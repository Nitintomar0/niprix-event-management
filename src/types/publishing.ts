import type { EventLifecycleStatus } from "@/types/tickets";
import type { BuilderEventContext, BuilderPageState } from "@/types/page-builder";
import type { RegistrationFormDefinition } from "@/types/registration-form";
import type {
  EventCapacitySnapshot,
  TicketCategoryAvailability,
} from "@/types/tickets";

export type PublishCheckGroup =
  | "event"
  | "landing_page"
  | "registration_form"
  | "ticket_categories";

export type PublishCheckStatus =
  | "ready"
  | "needs_attention"
  | "action_required";

export interface PublishCheckItem {
  id: string;
  group: PublishCheckGroup;
  label: string;
  status: PublishCheckStatus;
  message: string;
  fixHref: string;
  fixLabel: string;
}

export interface PublishReadinessReport {
  canPublish: boolean;
  canOpenRegistration: boolean;
  readyCount: number;
  needsAttentionCount: number;
  actionRequiredCount: number;
  items: PublishCheckItem[];
  summaryMessage: string;
}

export interface PublishWorkspaceEvent {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  slug: string;
  category: string;
  status: EventLifecycleStatus;
  registrationOpen: boolean;
  startAt: string;
  endAt: string;
  timezone: string;
  eventMode: "online" | "offline";
  venueName: string | null;
  maxCapacity: number;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  nonCancelledRegistrations: number;
  totalRegistrations: number;
}

export interface PublishWorkspaceData {
  event: PublishWorkspaceEvent;
  capacitySnapshot: EventCapacitySnapshot;
  ticketAvailability: TicketCategoryAvailability[];
  readiness: PublishReadinessReport;
  siteOrigin: string | null;
  publicPath: string;
  activeFormEnabledFieldCount: number;
  visibleSectionCount: number;
}

export type PublicRegistrationGateStatus =
  | "open"
  | "not_started"
  | "closed"
  | "registration_closed"
  | "sold_out"
  | "no_active_tickets"
  | "form_unavailable";

export interface PublicEventData {
  event: BuilderEventContext & {
    registrationOpen: boolean;
    registrationStartAt: string | null;
    registrationEndAt: string | null;
    status: EventLifecycleStatus;
    bannerUrl: string | null;
    logoUrl: string | null;
    venueAddress: string | null;
  };
  page: BuilderPageState;
  mediaUrlMap: Record<string, string>;
  registrationForm: RegistrationFormDefinition | null;
  capacitySnapshot: EventCapacitySnapshot;
  ticketAvailability: TicketCategoryAvailability[];
  registrationGate: {
    status: PublicRegistrationGateStatus;
    canSelectTickets: boolean;
    headline: string;
    message: string;
  };
  availabilityPendingMigration: boolean;
  canonicalPath: string;
  siteOrigin: string | null;
}
