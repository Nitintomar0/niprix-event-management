export const EVENTS_PAGE_SIZE = 25;
const MAX_DIRECTORY_PAGE = 100_000;
const MAX_SEARCH_LENGTH = 120;

export type DirectoryEventStatus = "draft" | "published" | "cancelled";
export type DirectoryStatusFilter = "all" | DirectoryEventStatus;
export type DirectoryTimeframeFilter = "all" | "upcoming" | "past";

export interface ParsedEventsDirectoryParams {
  page: number;
  search: string;
  status: DirectoryStatusFilter;
  timeframe: DirectoryTimeframeFilter;
  hadInvalidPage: boolean;
}

const VALID_STATUSES = new Set<DirectoryStatusFilter>([
  "all",
  "draft",
  "published",
  "cancelled",
]);

const VALID_TIMEFRAMES = new Set<DirectoryTimeframeFilter>([
  "all",
  "upcoming",
  "past",
]);

function readSingleParam(
  raw: string | string[] | undefined
): string | undefined {
  if (Array.isArray(raw)) {
    return raw[0];
  }
  return raw;
}

export function parseEventsDirectorySearchParams(
  rawParams: Record<string, string | string[] | undefined>
): ParsedEventsDirectoryParams {
  const rawSearch = readSingleParam(rawParams.search) ?? "";
  const search = rawSearch.trim().slice(0, MAX_SEARCH_LENGTH);

  const rawStatus = (readSingleParam(rawParams.status) ?? "all")
    .trim()
    .toLowerCase() as DirectoryStatusFilter;
  const status: DirectoryStatusFilter = VALID_STATUSES.has(rawStatus)
    ? rawStatus
    : "all";

  const rawTimeframe = (readSingleParam(rawParams.timeframe) ?? "all")
    .trim()
    .toLowerCase() as DirectoryTimeframeFilter;
  const timeframe: DirectoryTimeframeFilter = VALID_TIMEFRAMES.has(rawTimeframe)
    ? rawTimeframe
    : "all";

  const rawPage = readSingleParam(rawParams.page);
  let page = 1;
  let hadInvalidPage = false;

  if (rawPage !== undefined) {
    const trimmedPage = rawPage.trim();
    if (/^[1-9]\d*$/.test(trimmedPage)) {
      const parsed = Number.parseInt(trimmedPage, 10);
      if (Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= MAX_DIRECTORY_PAGE) {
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
    status,
    timeframe,
    hadInvalidPage,
  };
}

export function buildEventsDirectoryHref(input: {
  page?: number;
  search?: string;
  status?: DirectoryStatusFilter;
  timeframe?: DirectoryTimeframeFilter;
}): string {
  const params = new URLSearchParams();

  const cleanSearch = (input.search ?? "").trim().slice(0, MAX_SEARCH_LENGTH);
  if (cleanSearch.length > 0) {
    params.set("search", cleanSearch);
  }

  if (input.status && input.status !== "all") {
    params.set("status", input.status);
  }

  if (input.timeframe && input.timeframe !== "all") {
    params.set("timeframe", input.timeframe);
  }

  if (input.page && input.page > 1) {
    params.set("page", String(input.page));
  }

  const queryString = params.toString();
  return queryString ? `/dashboard/events?${queryString}` : "/dashboard/events";
}
