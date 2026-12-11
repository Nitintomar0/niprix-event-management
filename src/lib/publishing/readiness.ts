import { isValidEventMediaPathForOwner } from "@/lib/supabase/storage";
import { isValidIanaTimeZone } from "@/lib/events/validation";
import {
  extractMediaPathsFromPageData,
  normalizeBuilderSection,
  normalizeBuilderTheme,
} from "@/lib/page-builder/validation";
import {
  isChoiceFieldType,
  saveRegistrationFormSchema,
} from "@/lib/registration-form/validation";
import {
  getEventCapacitySnapshot,
  getTicketCategoryAvailability,
  validateTicketAllocation,
} from "@/lib/tickets/capacity";
import { validateEventSlug } from "@/lib/publishing/slug";
import {
  PAGE_BUILDER_TEMPLATE_KEYS,
  type BuilderEventContext,
  type BuilderSection,
  type BuilderTemplateKey,
} from "@/types/page-builder";
import type { RegistrationFieldConfig } from "@/types/registration-form";
import type { EventLifecycleStatus, TicketCategoryRecord } from "@/types/tickets";
import type { PublishCheckItem, PublishReadinessReport } from "@/types/publishing";

export interface ReadinessEvaluationInput {
  event: {
    id: string;
    organizationId: string;
    name: string;
    slug: string;
    description: string | null;
    category: string;
    startAt: string;
    endAt: string;
    timezone: string;
    eventMode: "online" | "offline";
    venueName: string | null;
    venueAddress: string | null;
    organizerName: string;
    organizerEmail: string;
    maxCapacity: number;
    registrationStartAt: string | null;
    registrationEndAt: string | null;
    status: EventLifecycleStatus;
    registrationOpen: boolean;
    bannerPath: string | null;
    logoPath: string | null;
    nonCancelledRegistrations: number;
  };
  page: {
    id: string;
    templateKey: string;
    heading: string;
    description: string;
    highlights: string[];
    theme: unknown;
    rawSections: Array<{
      id: string;
      section_type: string;
      title: string;
      sort_order: number;
      is_visible: boolean;
      content: unknown;
    }>;
  } | null;
  form: {
    id: string;
    title: string;
    description: string;
    isActive: boolean;
    fields: RegistrationFieldConfig[];
  } | null;
  categories: TicketCategoryRecord[];
  now?: Date;
}

/**
 * Evaluates all server-side publishing & registration readiness invariants
 * across Event, Landing Page, Registration Form, and Ticket Categories.
 */
export function evaluateEventPublishReadiness(
  input: ReadinessEvaluationInput
): PublishReadinessReport {
  const { event, page, form, categories, now = new Date() } = input;
  const items: PublishCheckItem[] = [];

  const editHref = `/dashboard/events/${event.id}/edit`;
  const pageBuilderHref = `/dashboard/events/${event.id}/page-builder`;
  const formBuilderHref = `/dashboard/events/${event.id}/form-builder`;
  const ticketsHref = `/dashboard/events/${event.id}/tickets`;

  // ---------------------------------------------------------------------------
  // 1. EVENT DETAILS, SLUG, SCHEDULE & CAPACITY
  // ---------------------------------------------------------------------------
  const slugCheck = validateEventSlug(event.slug);
  const startMs = Date.parse(event.startAt);
  const endMs = Date.parse(event.endAt);
  const hasValidDates =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs;
  const hasValidTz = isValidIanaTimeZone(event.timezone);
  const hasVenueWhenOffline =
    event.eventMode === "online" ||
    (Boolean(event.venueName?.trim()) && Boolean(event.venueAddress?.trim()));

  if (event.status === "cancelled") {
    items.push({
      id: "event-lifecycle",
      group: "event",
      label: "Event Lifecycle Status",
      status: "action_required",
      message:
        "This event is cancelled. Cancelled events cannot be republished while preserving historical safety.",
      fixHref: editHref,
      fixLabel: "Review Event",
    });
  } else if (
    event.name.trim().length < 2 ||
    event.category.trim().length < 2 ||
    event.organizerName.trim().length < 2 ||
    !event.organizerEmail.includes("@") ||
    !hasVenueWhenOffline
  ) {
    items.push({
      id: "event-details",
      group: "event",
      label: "Essential Event Details",
      status: "action_required",
      message:
        "Event name, category, organizer contact, and venue details (for in-person events) must be complete.",
      fixHref: editHref,
      fixLabel: "Edit Event Details",
    });
  } else {
    items.push({
      id: "event-details",
      group: "event",
      label: "Essential Event Details",
      status: "ready",
      message: `${event.name} (${event.category}) is complete.`,
      fixHref: editHref,
      fixLabel: "Edit Event",
    });
  }

  if (!slugCheck.ok) {
    items.push({
      id: "event-slug",
      group: "event",
      label: "Public URL Slug",
      status: "action_required",
      message: slugCheck.error,
      fixHref: `/dashboard/events/${event.id}/publish`,
      fixLabel: "Update Slug",
    });
  } else {
    items.push({
      id: "event-slug",
      group: "event",
      label: "Public URL Slug",
      status: "ready",
      message: `/event/${slugCheck.slug} follows NIPRIX URL rules.`,
      fixHref: `/dashboard/events/${event.id}/publish`,
      fixLabel: "Manage Slug",
    });
  }

  if (!hasValidDates || !hasValidTz) {
    items.push({
      id: "event-schedule",
      group: "event",
      label: "Event Schedule & Timezone",
      status: "action_required",
      message:
        "Event start/end timestamps and IANA timezone must be valid with end time after start time.",
      fixHref: editHref,
      fixLabel: "Fix Schedule",
    });
  } else {
    items.push({
      id: "event-schedule",
      group: "event",
      label: "Event Schedule & Timezone",
      status: "ready",
      message: `Valid schedule configured in ${event.timezone}.`,
      fixHref: editHref,
      fixLabel: "Edit Schedule",
    });
  }

  if (
    !Number.isInteger(event.maxCapacity) ||
    event.maxCapacity < 1 ||
    event.maxCapacity < event.nonCancelledRegistrations
  ) {
    items.push({
      id: "event-capacity",
      group: "event",
      label: "Event Capacity",
      status: "action_required",
      message:
        event.maxCapacity < event.nonCancelledRegistrations
          ? `Event maximum capacity (${event.maxCapacity}) is lower than existing occupied registrations (${event.nonCancelledRegistrations}).`
          : "Event maximum capacity must be a positive whole number.",
      fixHref: editHref,
      fixLabel: "Update Capacity",
    });
  } else {
    items.push({
      id: "event-capacity",
      group: "event",
      label: "Event Capacity",
      status: "ready",
      message: `Capacity ceiling set to ${event.maxCapacity.toLocaleString()} seats.`,
      fixHref: editHref,
      fixLabel: "Adjust Capacity",
    });
  }

  // ---------------------------------------------------------------------------
  // 2. LANDING PAGE READINESS (PART 7)
  // ---------------------------------------------------------------------------
  if (!page) {
    items.push({
      id: "page-exists",
      group: "landing_page",
      label: "Event Landing Page",
      status: "action_required",
      message:
        "No saved landing page exists yet. Open the Landing Page Builder to initialize and save your page.",
      fixHref: pageBuilderHref,
      fixLabel: "Open Page Builder",
    });
  } else {
    const templateSupported = PAGE_BUILDER_TEMPLATE_KEYS.includes(
      page.templateKey as BuilderTemplateKey
    );
    const dummyContext: Pick<
      BuilderEventContext,
      "name" | "description" | "eventBannerPath"
    > = {
      name: event.name,
      description: event.description ?? "",
      eventBannerPath: event.bannerPath,
    };
    const normalizedTheme = normalizeBuilderTheme(page.theme, dummyContext);
    const normalizedSections: BuilderSection[] = [];
    let hasInvalidSection = false;

    for (const rawSection of page.rawSections) {
      const normalized = normalizeBuilderSection(rawSection);
      if (!normalized) {
        hasInvalidSection = true;
      } else {
        normalizedSections.push(normalized);
      }
    }

    const mediaPaths = extractMediaPathsFromPageData(
      normalizedTheme,
      normalizedSections
    );
    const hasForeignMedia = mediaPaths.some(
      (path) =>
        !isValidEventMediaPathForOwner(path, event.organizationId, event.id)
    );

    const hasHeading = page.heading.trim().length >= 2;
    const hasDescription =
      page.description.trim().length > 0 ||
      normalizedTheme.heroDescription.trim().length > 0 ||
      Boolean(event.description?.trim());
    const visibleSections = normalizedSections.filter((sec) => sec.isVisible);

    if (!templateSupported || hasInvalidSection || hasForeignMedia || !hasHeading) {
      items.push({
        id: "page-config",
        group: "landing_page",
        label: "Landing Page Configuration",
        status: "action_required",
        message: !templateSupported
          ? `Unsupported landing page template "${page.templateKey}".`
          : hasForeignMedia
            ? "One or more landing page media paths do not belong to this organization and event."
            : !hasHeading
              ? "Landing page heading is empty."
              : "One or more landing page sections contain an unsupported section type.",
        fixHref: pageBuilderHref,
        fixLabel: "Fix Landing Page",
      });
    } else if (!hasDescription || visibleSections.length === 0) {
      items.push({
        id: "page-config",
        group: "landing_page",
        label: "Landing Page Content",
        status: "needs_attention",
        message:
          visibleSections.length === 0
            ? "Landing page is valid, but zero sections are visible. Visitors will only see the hero, tickets, and registration form."
            : "Add a descriptive subtitle in Page Builder or Event Details so visitors understand the event at a glance.",
        fixHref: pageBuilderHref,
        fixLabel: "Customize Page",
      });
    } else {
      items.push({
        id: "page-config",
        group: "landing_page",
        label: "Landing Page Content & Media",
        status: "ready",
        message: `${visibleSections.length} visible section(s) and verified media ready.`,
        fixHref: pageBuilderHref,
        fixLabel: "Edit Page",
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 3. REGISTRATION FORM READINESS (PART 8)
  // ---------------------------------------------------------------------------
  if (!form) {
    items.push({
      id: "form-exists",
      group: "registration_form",
      label: "Registration Form",
      status: "action_required",
      message:
        "No registration form exists yet. Open the Registration Form Builder to configure and save attendee questions.",
      fixHref: formBuilderHref,
      fixLabel: "Open Form Builder",
    });
  } else {
    const enabledFields = form.fields.filter((f) => f.isEnabled);
    const schemaCheck = saveRegistrationFormSchema.safeParse({
      eventId: event.id,
      formId: form.id,
      title: form.title,
      description: form.description,
      isActive: form.isActive,
      fields: form.fields.map((f, idx) => ({ ...f, sortOrder: idx })),
    });
    const invalidChoiceField = enabledFields.find(
      (f) =>
        isChoiceFieldType(f.fieldType) &&
        f.options.filter((opt) => opt.trim().length > 0).length === 0
    );

    if (!form.isActive) {
      items.push({
        id: "form-valid",
        group: "registration_form",
        label: "Registration Form Status",
        status: "action_required",
        message:
          "Registration form is currently inactive. Activate the form in Form Builder before publishing.",
        fixHref: formBuilderHref,
        fixLabel: "Activate Form",
      });
    } else if (enabledFields.length === 0) {
      items.push({
        id: "form-valid",
        group: "registration_form",
        label: "Registration Form Fields",
        status: "action_required",
        message:
          "At least one enabled registration field is required before publishing.",
        fixHref: formBuilderHref,
        fixLabel: "Add Form Fields",
      });
    } else if (invalidChoiceField || !schemaCheck.success) {
      items.push({
        id: "form-valid",
        group: "registration_form",
        label: "Registration Form Validation",
        status: "action_required",
        message: invalidChoiceField
          ? `Choice field "${invalidChoiceField.label}" must define at least one option.`
          : schemaCheck.error?.issues[0]?.message ??
            "Registration form definition failed validation.",
        fixHref: formBuilderHref,
        fixLabel: "Fix Form Fields",
      });
    } else {
      items.push({
        id: "form-valid",
        group: "registration_form",
        label: "Registration Form",
        status: "ready",
        message: `Active form "${form.title}" with ${enabledFields.length} enabled field(s).`,
        fixHref: formBuilderHref,
        fixLabel: "Edit Form",
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 4. TICKET CATEGORIES & CAPACITY READINESS (PART 9)
  // ---------------------------------------------------------------------------
  const activeCategories = categories.filter((c) => c.isActive);
  const allocationResult = validateTicketAllocation({
    maxCapacity: event.maxCapacity,
    nonCancelledEventRegistrations: event.nonCancelledRegistrations,
    categories,
  });

  if (activeCategories.length === 0) {
    items.push({
      id: "tickets-active",
      group: "ticket_categories",
      label: "Active Ticket Categories",
      status: "action_required",
      message:
        "Configure and enable at least one free ticket category (e.g. General) before publishing.",
      fixHref: ticketsHref,
      fixLabel: "Configure Tickets",
    });
  } else if (!allocationResult.valid) {
    items.push({
      id: "tickets-active",
      group: "ticket_categories",
      label: "Ticket Capacity & Uniqueness",
      status: "action_required",
      message:
        allocationResult.errors[0] ??
        "Ticket category allocations exceed capacity or contain validation errors.",
      fixHref: ticketsHref,
      fixLabel: "Fix Ticket Allocations",
    });
  } else {
    items.push({
      id: "tickets-active",
      group: "ticket_categories",
      label: "Ticket Categories & Allocation",
      status: "ready",
      message: `${activeCategories.length} active pass tier(s) allocating ${allocationResult.totalAllocatedActive.toLocaleString()} of ${event.maxCapacity.toLocaleString()} seats.`,
      fixHref: ticketsHref,
      fixLabel: "Manage Tickets",
    });
  }

  // Advisory check on registration availability when publishing
  const snapshot = getEventCapacitySnapshot(event, categories, now);
  const availabilities = activeCategories.map((cat) =>
    getTicketCategoryAvailability(cat, snapshot, {
      requirePublishedAndOpen: false,
      now,
    })
  );
  const hasOpenWindowAndSeats = availabilities.some(
    (a) => a.remainingSeats > 0 && a.windowStatus === "open"
  );

  if (snapshot.windowStatus === "closed") {
    items.push({
      id: "tickets-window",
      group: "ticket_categories",
      label: "Registration Window Schedule",
      status: "needs_attention",
      message:
        "The event registration window has already ended. Visitors will see the event page with registrations marked closed unless you extend the registration window.",
      fixHref: ticketsHref,
      fixLabel: "Update Window",
    });
  } else if (snapshot.remainingCapacity <= 0) {
    items.push({
      id: "tickets-window",
      group: "ticket_categories",
      label: "Remaining Event Capacity",
      status: "needs_attention",
      message:
        "All seats up to Maximum Event Capacity are currently occupied. Public visitors will see this event as Sold Out unless capacity increases.",
      fixHref: editHref,
      fixLabel: "Increase Capacity",
    });
  }

  const readyCount = items.filter((item) => item.status === "ready").length;
  const needsAttentionCount = items.filter(
    (item) => item.status === "needs_attention"
  ).length;
  const actionRequiredCount = items.filter(
    (item) => item.status === "action_required"
  ).length;

  const canPublish = actionRequiredCount === 0 && event.status !== "cancelled";
  const canOpenRegistration =
    event.status === "published" &&
    actionRequiredCount === 0 &&
    snapshot.remainingCapacity > 0 &&
    snapshot.windowStatus !== "closed" &&
    hasOpenWindowAndSeats;

  const summaryMessage =
    event.status === "cancelled"
      ? "Cancelled events cannot be published."
      : canPublish
        ? needsAttentionCount > 0
          ? "Ready to publish, with advisory notes to review."
          : "All checks passed. Ready to publish your event."
        : `${actionRequiredCount} required item(s) must be resolved before publishing.`;

  return {
    canPublish,
    canOpenRegistration,
    readyCount,
    needsAttentionCount,
    actionRequiredCount,
    items,
    summaryMessage,
  };
}
