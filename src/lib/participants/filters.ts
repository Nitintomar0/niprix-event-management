import {
  MAX_PARTICIPANTS_PAGE,
  MAX_PARTICIPANT_SEARCH_LENGTH,
  UUID_REGEX,
  isValidCalendarDateString,
} from "@/lib/participants/validation";
import type {
  ParsedParticipantQueryParams,
  ParticipantSortOption,
  ParticipantStatusFilter,
} from "@/types/participants";

const VALID_STATUSES = new Set<ParticipantStatusFilter>([
  "all",
  "pending",
  "confirmed",
  "checked_in",
  "waitlisted",
  "cancelled",
]);

const VALID_SORTS = new Set<ParticipantSortOption>([
  "newest",
  "oldest",
  "name_asc",
  "code_asc",
]);

function readSingleParam(
  raw: string | string[] | undefined
): string | undefined {
  if (Array.isArray(raw)) {
    return raw[0];
  }
  return raw;
}

export function parseParticipantsSearchParams(
  rawParams: Record<string, string | string[] | undefined>,
  options: { lockedEventId?: string } = {}
): ParsedParticipantQueryParams {
  const rawSearch = readSingleParam(rawParams.search) ?? "";
  const search = rawSearch.trim().slice(0, MAX_PARTICIPANT_SEARCH_LENGTH);

  let eventId = "all";
  if (options.lockedEventId) {
    eventId = options.lockedEventId;
  } else {
    const rawEvent = (readSingleParam(rawParams.eventId) ?? "all").trim();
    if (rawEvent !== "all" && UUID_REGEX.test(rawEvent)) {
      eventId = rawEvent;
    }
  }

  let ticketCategoryId = "all";
  const rawTicket = (readSingleParam(rawParams.ticketId) ?? "all").trim();
  if (rawTicket !== "all" && UUID_REGEX.test(rawTicket)) {
    ticketCategoryId = rawTicket;
  }

  const rawStatus = (readSingleParam(rawParams.status) ?? "all")
    .trim()
    .toLowerCase() as ParticipantStatusFilter;
  const status: ParticipantStatusFilter = VALID_STATUSES.has(rawStatus)
    ? rawStatus
    : "all";

  const rawStartDate = (readSingleParam(rawParams.startDate) ?? "").trim();
  let startDate = isValidCalendarDateString(rawStartDate) ? rawStartDate : "";

  const rawEndDate = (readSingleParam(rawParams.endDate) ?? "").trim();
  let endDate = isValidCalendarDateString(rawEndDate) ? rawEndDate : "";

  // Normalize inverted date bounds defensively
  if (startDate && endDate && endDate < startDate) {
    const swap = startDate;
    startDate = endDate;
    endDate = swap;
  }

  const rawSort = (readSingleParam(rawParams.sort) ?? "newest")
    .trim()
    .toLowerCase() as ParticipantSortOption;
  const sort: ParticipantSortOption = VALID_SORTS.has(rawSort)
    ? rawSort
    : "newest";

  const rawPage = readSingleParam(rawParams.page);
  let page = 1;
  let hadInvalidPage = false;

  if (rawPage !== undefined) {
    const trimmed = rawPage.trim();
    if (/^[1-9]\d*$/.test(trimmed)) {
      const parsed = Number.parseInt(trimmed, 10);
      if (
        Number.isSafeInteger(parsed) &&
        parsed >= 1 &&
        parsed <= MAX_PARTICIPANTS_PAGE
      ) {
        page = parsed;
      } else {
        hadInvalidPage = true;
      }
    } else {
      hadInvalidPage = true;
    }
  }

  return {
    page,
    search,
    eventId,
    ticketCategoryId,
    status,
    startDate,
    endDate,
    sort,
    hadInvalidPage,
  };
}

export function buildParticipantsQueryString(
  input: Partial<Omit<ParsedParticipantQueryParams, "hadInvalidPage">>,
  options: { includePage?: boolean; lockedEventId?: string } = {}
): string {
  const params = new URLSearchParams();

  const cleanSearch = (input.search ?? "")
    .trim()
    .slice(0, MAX_PARTICIPANT_SEARCH_LENGTH);
  if (cleanSearch) {
    params.set("search", cleanSearch);
  }

  if (
    !options.lockedEventId &&
    input.eventId &&
    input.eventId !== "all" &&
    UUID_REGEX.test(input.eventId)
  ) {
    params.set("eventId", input.eventId);
  }

  if (
    input.ticketCategoryId &&
    input.ticketCategoryId !== "all" &&
    UUID_REGEX.test(input.ticketCategoryId)
  ) {
    params.set("ticketId", input.ticketCategoryId);
  }

  if (input.status && input.status !== "all") {
    params.set("status", input.status);
  }

  if (input.startDate && isValidCalendarDateString(input.startDate)) {
    params.set("startDate", input.startDate);
  }

  if (input.endDate && isValidCalendarDateString(input.endDate)) {
    params.set("endDate", input.endDate);
  }

  if (input.sort && input.sort !== "newest") {
    params.set("sort", input.sort);
  }

  if (options.includePage !== false && input.page && input.page > 1) {
    params.set("page", String(input.page));
  }

  return params.toString();
}

export function buildParticipantsHref(
  basePath: string,
  input: Partial<Omit<ParsedParticipantQueryParams, "hadInvalidPage">>,
  options: { lockedEventId?: string } = {}
): string {
  const qs = buildParticipantsQueryString(input, {
    includePage: true,
    lockedEventId: options.lockedEventId,
  });
  return qs ? `${basePath}?${qs}` : basePath;
}

export function buildParticipantsExportHref(
  input: Partial<Omit<ParsedParticipantQueryParams, "hadInvalidPage" | "page">>,
  options: { lockedEventId?: string } = {}
): string {
  const params = new URLSearchParams(
    buildParticipantsQueryString(input, { includePage: false })
  );
  if (options.lockedEventId) {
    params.set("eventId", options.lockedEventId);
    params.set("scope", "event");
  } else {
    params.set("scope", "organization");
  }
  return `/api/dashboard/participants/export?${params.toString()}`;
}
