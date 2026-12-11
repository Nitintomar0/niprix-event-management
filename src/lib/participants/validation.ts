import {
  resolveSafeEventTimeZone,
  wallClockToUtcIso,
} from "@/lib/events/validation";

export const PARTICIPANTS_PAGE_SIZE = 25;
export const MAX_PARTICIPANTS_PAGE = 100_000;
export const MAX_PARTICIPANT_SEARCH_LENGTH = 120;
export const MAX_CSV_EXPORT_ROWS = 5_000;
export const CSV_EXPORT_BATCH_SIZE = 500;

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const DATE_PARAM_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidCalendarDateString(raw: string): boolean {
  if (!DATE_PARAM_REGEX.test(raw)) {
    return false;
  }
  const [yStr, mStr, dStr] = raw.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(y, m - 1, d));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === m - 1 &&
    probe.getUTCDate() === d
  );
}

export function addDaysToCalendarDate(isoDate: string, days: number): string | null {
  if (!isValidCalendarDateString(isoDate)) {
    return null;
  }
  const [yStr, mStr, dStr] = isoDate.split("-");
  const probe = new Date(
    Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + days)
  );
  const yyyy = String(probe.getUTCFullYear()).padStart(4, "0");
  const mm = String(probe.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(probe.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Escapes user search input safely for PostgREST `.or()` `ilike` queries across
 * `participant_name`, `email`, `phone`, and `registration_code`.
 */
export function buildParticipantSearchOrFilter(rawSearch: string): string | null {
  const sanitized = rawSearch
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, MAX_PARTICIPANT_SEARCH_LENGTH);

  if (!sanitized) {
    return null;
  }

  const escaped = sanitized
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\*/g, "")
    .replace(/%/g, "\\%")
    .replace(/_/g, "\\_");

  if (!escaped) {
    return "id.eq.00000000-0000-0000-0000-000000000000";
  }

  const pattern = `"%${escaped}%"`;
  return [
    `participant_name.ilike.${pattern}`,
    `email.ilike.${pattern}`,
    `phone.ilike.${pattern}`,
    `registration_code.ilike.${pattern}`,
  ].join(",");
}

/**
 * Computes inclusive UTC start (`>=`) and exclusive UTC end (`<` next day 00:00)
 * boundaries interpreted in `timeZone` (`UTC` for org-wide view, `event.timezone`
 * for event-specific view).
 */
export function computeParticipantDateBoundsUtc(params: {
  startDate?: string;
  endDate?: string;
  timeZone?: string;
}): { startUtcIso: string | null; endExclusiveUtcIso: string | null } {
  const tz = resolveSafeEventTimeZone(params.timeZone ?? "UTC");
  let startUtcIso: string | null = null;
  let endExclusiveUtcIso: string | null = null;

  if (params.startDate && isValidCalendarDateString(params.startDate)) {
    startUtcIso = wallClockToUtcIso(`${params.startDate}T00:00`, tz);
  }

  if (params.endDate && isValidCalendarDateString(params.endDate)) {
    const nextDay = addDaysToCalendarDate(params.endDate, 1);
    if (nextDay) {
      endExclusiveUtcIso = wallClockToUtcIso(`${nextDay}T00:00`, tz);
    }
  }

  return { startUtcIso, endExclusiveUtcIso };
}
