import { resolveSafeEventTimeZone } from "@/lib/events/validation";

export interface RegistrationTrendDay {
  dateKey: string; // YYYY-MM-DD
  label: string; // e.g. Dec 11
  count: number;
}

export interface RegistrationTrendSummary {
  days: RegistrationTrendDay[];
  totalInWindow: number;
  peakCount: number;
  peakLabel: string | null;
  timezone: string;
}

function toCalendarDateKey(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const yyyy = parts.find((p) => p.type === "year")?.value ?? "1970";
    const mm = parts.find((p) => p.type === "month")?.value ?? "01";
    const dd = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function formatDayLabel(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    return date.toISOString().slice(5, 10);
  }
}

/**
 * Aggregates real PostgreSQL `registrations.created_at` timestamps into exact
 * contiguous calendar-day buckets over the trailing `windowDays` window.
 */
export function buildDailyRegistrationTrend(
  createdAtTimestamps: string[],
  options: {
    windowDays?: number;
    timeZone?: string;
    now?: Date;
  } = {}
): RegistrationTrendSummary {
  const windowDays = Math.min(30, Math.max(7, options.windowDays ?? 14));
  const timeZone = resolveSafeEventTimeZone(options.timeZone ?? "UTC");
  const now = options.now ?? new Date();

  const buckets = new Map<string, RegistrationTrendDay>();
  const orderedKeys: string[] = [];

  for (let offset = windowDays - 1; offset >= 0; offset -= 1) {
    const dayDate = new Date(now.getTime() - offset * 86_400_000);
    const key = toCalendarDateKey(dayDate, timeZone);
    if (!buckets.has(key)) {
      const entry: RegistrationTrendDay = {
        dateKey: key,
        label: formatDayLabel(dayDate, timeZone),
        count: 0,
      };
      buckets.set(key, entry);
      orderedKeys.push(key);
    }
  }

  for (const iso of createdAtTimestamps) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) continue;
    const key = toCalendarDateKey(d, timeZone);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.count += 1;
    }
  }

  const days = orderedKeys.map((key) => buckets.get(key)!);
  let totalInWindow = 0;
  let peakCount = 0;
  let peakLabel: string | null = null;

  for (const day of days) {
    totalInWindow += day.count;
    if (day.count > peakCount) {
      peakCount = day.count;
      peakLabel = day.label;
    }
  }

  return {
    days,
    totalInWindow,
    peakCount,
    peakLabel,
    timezone: timeZone,
  };
}
