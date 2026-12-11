export type EventLifecycleStatus = "draft" | "published" | "cancelled";

export type RegistrationWindowStatus = "not_started" | "open" | "closed";

export type TicketAvailabilityStatus =
  | "open"
  | "not_started"
  | "closed"
  | "sold_out"
  | "disabled"
  | "event_closed";

export interface TicketCategoryRecord {
  id: string;
  eventId: string;
  name: string;
  description: string;
  quantity: number;
  sortOrder: number;
  isActive: boolean;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  activeRegistrations: number;
  totalRegistrations: number;
}

export interface EventCapacitySnapshot {
  eventId: string;
  eventStatus: EventLifecycleStatus;
  registrationOpen: boolean;
  timezone: string;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  windowStatus: RegistrationWindowStatus;
  maxCapacity: number;
  occupiedCapacity: number;
  remainingCapacity: number;
  totalAllocatedActive: number;
  unallocatedCapacity: number;
  isOverAllocated: boolean;
  allocationPercent: number;
  occupancyPercent: number;
}

export interface TicketCategoryAvailability {
  categoryId: string;
  name: string;
  description: string;
  quantity: number;
  activeRegistrations: number;
  totalRegistrations: number;
  remainingSeats: number;
  isActive: boolean;
  isSoldOut: boolean;
  windowStatus: RegistrationWindowStatus;
  effectiveStartAt: string | null;
  effectiveEndAt: string | null;
  status: TicketAvailabilityStatus;
  statusLabel: string;
}

export interface TicketEventContext {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  slug: string;
  startAt: string;
  endAt: string;
  timezone: string;
  eventMode: "online" | "offline";
  status: EventLifecycleStatus;
  registrationOpen: boolean;
  maxCapacity: number;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  nonCancelledRegistrations: number;
}
