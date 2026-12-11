import type {
  EventCapacitySnapshot,
  EventLifecycleStatus,
  RegistrationWindowStatus,
  TicketAvailabilityStatus,
  TicketCategoryAvailability,
  TicketCategoryRecord,
} from "@/types/tickets";

export interface RegistrationWindowCheckInput {
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  now?: Date;
}

export interface RegistrationWindowCheckResult {
  isOpen: boolean;
  status: RegistrationWindowStatus;
  label: string;
}

/**
 * Evaluates a registration window against authoritative server time (`now`).
 * Half-open bounds inclusive of start & end timestamps match SQL RLS checks.
 */
export function isRegistrationWindowOpen({
  registrationStartAt,
  registrationEndAt,
  now = new Date(),
}: RegistrationWindowCheckInput): RegistrationWindowCheckResult {
  const nowMs = now.getTime();

  if (registrationStartAt) {
    const startMs = Date.parse(registrationStartAt);
    if (!Number.isNaN(startMs) && nowMs < startMs) {
      return {
        isOpen: false,
        status: "not_started",
        label: "Not Started",
      };
    }
  }

  if (registrationEndAt) {
    const endMs = Date.parse(registrationEndAt);
    if (!Number.isNaN(endMs) && nowMs > endMs) {
      return {
        isOpen: false,
        status: "closed",
        label: "Closed",
      };
    }
  }

  return {
    isOpen: true,
    status: "open",
    label: "Open",
  };
}

export interface EventCapacitySnapshotInput {
  id: string;
  status: EventLifecycleStatus;
  registrationOpen: boolean;
  timezone: string;
  registrationStartAt: string | null;
  registrationEndAt: string | null;
  maxCapacity: number;
  nonCancelledRegistrations: number;
}

/**
 * Computes event-level capacity, active ticket allocation sums, and window
 * status from authoritative database figures.
 */
export function getEventCapacitySnapshot(
  event: EventCapacitySnapshotInput,
  categories: Array<Pick<TicketCategoryRecord, "quantity" | "isActive">>,
  now: Date = new Date()
): EventCapacitySnapshot {
  const maxCapacity = Math.max(1, Math.floor(event.maxCapacity));
  const occupiedCapacity = Math.max(
    0,
    Math.floor(event.nonCancelledRegistrations)
  );
  const remainingCapacity = Math.max(0, maxCapacity - occupiedCapacity);

  const totalAllocatedActive = categories.reduce(
    (sum, cat) => (cat.isActive ? sum + Math.max(0, Math.floor(cat.quantity)) : sum),
    0
  );
  const unallocatedCapacity = Math.max(0, maxCapacity - totalAllocatedActive);
  const isOverAllocated = totalAllocatedActive > maxCapacity;

  const allocationPercent = Math.min(
    100,
    Math.round((totalAllocatedActive / maxCapacity) * 100)
  );
  const occupancyPercent = Math.min(
    100,
    Math.round((occupiedCapacity / maxCapacity) * 100)
  );

  const windowCheck = isRegistrationWindowOpen({
    registrationStartAt: event.registrationStartAt,
    registrationEndAt: event.registrationEndAt,
    now,
  });

  return {
    eventId: event.id,
    eventStatus: event.status,
    registrationOpen: event.registrationOpen,
    timezone: event.timezone,
    registrationStartAt: event.registrationStartAt,
    registrationEndAt: event.registrationEndAt,
    windowStatus: windowCheck.status,
    maxCapacity,
    occupiedCapacity,
    remainingCapacity,
    totalAllocatedActive,
    unallocatedCapacity,
    isOverAllocated,
    allocationPercent,
    occupancyPercent,
  };
}

export interface AvailabilityOptions {
  /**
   * When true (Part 11 / public registration checks), `event.status === 'published'`
   * and `event.registrationOpen === true` are required for `'open'` status.
   * When false (organizer preview on draft events), window and capacity rules are
   * evaluated without failing solely because the draft is unpublished.
   */
  requirePublishedAndOpen?: boolean;
  now?: Date;
}

/**
 * Single source of truth for per-category remaining seats and availability status.
 * Remaining seats are bounded by both the category's remaining allocation and the
 * event's remaining global capacity so category numbers never overstate availability.
 */
export function getTicketCategoryAvailability(
  category: TicketCategoryRecord,
  eventSnapshot: EventCapacitySnapshot,
  options: AvailabilityOptions = {}
): TicketCategoryAvailability {
  const requirePublishedAndOpen = options.requirePublishedAndOpen ?? true;
  const now = options.now ?? new Date();

  const effectiveStartAt =
    category.registrationStartAt ?? eventSnapshot.registrationStartAt;
  const effectiveEndAt =
    category.registrationEndAt ?? eventSnapshot.registrationEndAt;

  const windowCheck = isRegistrationWindowOpen({
    registrationStartAt: effectiveStartAt,
    registrationEndAt: effectiveEndAt,
    now,
  });

  const rawCategoryRemaining = Math.max(
    0,
    category.quantity - category.activeRegistrations
  );
  const remainingSeats = Math.max(
    0,
    Math.min(rawCategoryRemaining, eventSnapshot.remainingCapacity)
  );
  const isSoldOut = remainingSeats <= 0;

  let status: TicketAvailabilityStatus;
  let statusLabel: string;

  if (!category.isActive) {
    status = "disabled";
    statusLabel = "Disabled";
  } else if (eventSnapshot.eventStatus === "cancelled") {
    status = "event_closed";
    statusLabel = "Event Closed";
  } else if (
    requirePublishedAndOpen &&
    (eventSnapshot.eventStatus !== "published" || !eventSnapshot.registrationOpen)
  ) {
    status = "event_closed";
    statusLabel = "Event Closed";
  } else if (windowCheck.status === "not_started") {
    status = "not_started";
    statusLabel = "Not Started";
  } else if (windowCheck.status === "closed") {
    status = "closed";
    statusLabel = "Closed";
  } else if (isSoldOut) {
    status = "sold_out";
    statusLabel = "Sold Out";
  } else {
    status = "open";
    statusLabel = "Open";
  }

  return {
    categoryId: category.id,
    name: category.name,
    description: category.description,
    quantity: category.quantity,
    activeRegistrations: category.activeRegistrations,
    totalRegistrations: category.totalRegistrations,
    remainingSeats,
    isActive: category.isActive,
    isSoldOut,
    windowStatus: windowCheck.status,
    effectiveStartAt,
    effectiveEndAt,
    status,
    statusLabel,
  };
}

export interface ValidateTicketAllocationInput {
  maxCapacity: number;
  nonCancelledEventRegistrations: number;
  categories: Array<{
    id: string;
    name: string;
    quantity: number;
    isActive: boolean;
    activeRegistrations: number;
  }>;
}

export interface ValidateTicketAllocationResult {
  valid: boolean;
  errors: string[];
  totalAllocatedActive: number;
  remainingUnallocated: number;
}

/**
 * Validates that active category allocations never exceed `events.max_capacity`,
 * event capacity covers non-cancelled registrations, category names are unique
 * case-insensitively, and no category's quantity drops below active registrations.
 */
export function validateTicketAllocation(
  input: ValidateTicketAllocationInput
): ValidateTicketAllocationResult {
  const errors: string[] = [];
  const seenNames = new Set<string>();
  let totalAllocatedActive = 0;

  if (input.maxCapacity < input.nonCancelledEventRegistrations) {
    errors.push(
      `Event maximum capacity (${input.maxCapacity.toLocaleString()}) cannot be lower than existing non-cancelled registrations (${input.nonCancelledEventRegistrations.toLocaleString()}).`
    );
  }

  for (const cat of input.categories) {
    const normalizedName = cat.name.trim().toLowerCase();
    if (seenNames.has(normalizedName)) {
      errors.push(
        `Ticket category name "${cat.name.trim()}" is duplicated. Category names must be unique per event.`
      );
    }
    seenNames.add(normalizedName);

    if (cat.quantity < cat.activeRegistrations) {
      errors.push(
        `Category "${cat.name}" quantity (${cat.quantity.toLocaleString()}) cannot be lower than its ${cat.activeRegistrations.toLocaleString()} existing active registration(s).`
      );
    }

    if (cat.isActive) {
      totalAllocatedActive += cat.quantity;
    }
  }

  if (totalAllocatedActive > input.maxCapacity) {
    errors.push(
      `Total active ticket allocation (${totalAllocatedActive.toLocaleString()}) exceeds the event maximum capacity (${input.maxCapacity.toLocaleString()}). Increase event maximum capacity or adjust category quantities.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    totalAllocatedActive,
    remainingUnallocated: Math.max(0, input.maxCapacity - totalAllocatedActive),
  };
}

export interface CanAcceptRegistrationInput {
  event: EventCapacitySnapshotInput;
  category: TicketCategoryRecord;
  allCategoriesForSnapshot: Array<
    Pick<TicketCategoryRecord, "quantity" | "isActive">
  >;
  now?: Date;
}

export interface CanAcceptRegistrationResult {
  allowed: boolean;
  status: TicketAvailabilityStatus;
  reason?: string;
  categoryRemaining: number;
  eventRemaining: number;
}

/**
 * Reusable registration eligibility gate for Part 11.
 *
 * IMPORTANT CONCURRENCY NOTE FOR PART 11:
 * Checking `canAcceptRegistration()` in application code is necessary for clear
 * UX and early validation, but NOT sufficient against concurrent race conditions.
 * Part 11 submission handlers MUST execute final seat verification and insert
 * inside a database-atomic transaction/RPC (e.g., row-level `FOR UPDATE` locking
 * on `events` and `ticket_categories`).
 */
export function canAcceptRegistration({
  event,
  category,
  allCategoriesForSnapshot,
  now = new Date(),
}: CanAcceptRegistrationInput): CanAcceptRegistrationResult {
  const snapshot = getEventCapacitySnapshot(
    event,
    allCategoriesForSnapshot,
    now
  );

  if (category.eventId !== event.id) {
    return {
      allowed: false,
      status: "disabled",
      reason: "Ticket category does not belong to this event.",
      categoryRemaining: 0,
      eventRemaining: snapshot.remainingCapacity,
    };
  }

  const availability = getTicketCategoryAvailability(category, snapshot, {
    requirePublishedAndOpen: true,
    now,
  });

  if (availability.status === "open") {
    return {
      allowed: true,
      status: "open",
      categoryRemaining: availability.remainingSeats,
      eventRemaining: snapshot.remainingCapacity,
    };
  }

  let reason: string;
  switch (availability.status) {
    case "disabled":
      reason = `Ticket category "${category.name}" is currently disabled.`;
      break;
    case "event_closed":
      reason =
        snapshot.eventStatus === "cancelled"
          ? "This event has been cancelled."
          : snapshot.eventStatus !== "published"
            ? "Event is not published for registration yet."
            : "Registration is currently closed by the organizer.";
      break;
    case "not_started":
      reason = "Registration window has not started yet.";
      break;
    case "closed":
      reason = "Registration window has closed.";
      break;
    case "sold_out":
      reason =
        snapshot.remainingCapacity <= 0
          ? "This event has reached maximum capacity."
          : `Ticket category "${category.name}" is sold out.`;
      break;
  }

  return {
    allowed: false,
    status: availability.status,
    reason,
    categoryRemaining: availability.remainingSeats,
    eventRemaining: snapshot.remainingCapacity,
  };
}
