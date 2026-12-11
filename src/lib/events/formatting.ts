import { resolveSafeEventTimeZone } from "@/lib/events/validation";
import type { EventCoverTheme } from "@/types/dashboard";

const COVER_THEMES: EventCoverTheme[] = ["navy", "cobalt", "slate", "amber"];

export function getTimeZoneShortLabel(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "short",
    }).formatToParts(date);
    return parts.find((part) => part.type === "timeZoneName")?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

export function formatEventDateRange(
  startIso: string,
  endIso: string,
  rawTimeZone: string
): { dateLabel: string; timeLabel: string } {
  const timeZone = resolveSafeEventTimeZone(rawTimeZone);
  const startDate = new Date(startIso);
  const endDate = new Date(endIso);

  const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const sameDay =
    dayKeyFormatter.format(startDate) === dayKeyFormatter.format(endDate);

  const dateFmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const dateShortFmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
  });

  const timeFmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const dateLabel = sameDay
    ? dateFmt.format(startDate)
    : `${dateShortFmt.format(startDate)} – ${dateFmt.format(endDate)}`;

  const tzShort = getTimeZoneShortLabel(startDate, timeZone);
  const timeLabel = `${timeFmt.format(startDate)} – ${timeFmt.format(endDate)} ${tzShort}`;

  return { dateLabel, timeLabel };
}

export function formatEventVenueLabel(params: {
  eventMode: "online" | "offline";
  venueName: string | null;
  venueAddress: string | null;
}): string {
  if (params.eventMode === "online") {
    return params.venueName?.trim() || "Online Event";
  }

  const parts = [
    params.venueName?.trim(),
    params.venueAddress?.trim(),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Venue TBA";
}

export function pickEventCoverTheme(index: number): EventCoverTheme {
  return COVER_THEMES[index % COVER_THEMES.length] ?? "navy";
}
