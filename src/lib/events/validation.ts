import { z } from "zod";
import {
  isSafeHttpUrl,
  MAX_EVENT_GALLERY_IMAGES,
  MAX_MEETING_OR_VIDEO_URL_LENGTH,
  parsePromoVideoEmbed,
} from "@/lib/events/media-links";

export const MAX_EVENT_NAME_LENGTH = 120;
export const MAX_EVENT_DESCRIPTION_LENGTH = 2000;
export const MAX_EVENT_CATEGORY_LENGTH = 60;
export const MAX_VENUE_NAME_LENGTH = 160;
export const MAX_VENUE_ADDRESS_LENGTH = 300;
export const MAX_PG_INTEGER = 2147483647;

export const EVENT_CATEGORY_PRESETS = [
  "Conference",
  "Summit",
  "Workshop",
  "Forum",
  "Roundtable",
  "Seminar",
  "Webinar",
  "Hackathon",
] as const;

export const COMMON_IANA_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const;

const ORGANIZER_PHONE_REGEX = /^\+?[0-9\s\-()]{7,24}$/;

export function isValidIanaTimeZone(timeZone: string): boolean {
  const candidate = timeZone.trim();
  if (!candidate) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function resolveSafeEventTimeZone(
  timeZone: string | null | undefined
): string {
  if (timeZone && isValidIanaTimeZone(timeZone)) {
    return timeZone.trim();
  }
  return "UTC";
}

/**
 * Generates a lowercase, hyphen-separated slug satisfying
 * `slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'`.
 */
export function generateBaseEventSlug(name: string): string {
  const normalized = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  const truncated = normalized.slice(0, 72).replace(/-+$/g, "");
  return truncated.length > 0 ? truncated : "niprix-event";
}

/**
 * Converts a wall-clock `YYYY-MM-DDTHH:mm` string interpreted in `timeZone`
 * into an accurate UTC ISO-8601 timestamp string.
 */
export function wallClockToUtcIso(
  dateTimeLocal: string,
  timeZone: string
): string | null {
  const trimmed = dateTimeLocal.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (!match || !isValidIanaTimeZone(timeZone)) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const check = new Date(utcGuess);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const getOffsetMs = (instantMs: number): number => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(new Date(instantMs));

    const partNum = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value ?? 0);

    const parsedHour = partNum("hour");
    const asUtc = Date.UTC(
      partNum("year"),
      partNum("month") - 1,
      partNum("day"),
      parsedHour === 24 ? 0 : parsedHour,
      partNum("minute"),
      partNum("second")
    );
    return asUtc - instantMs;
  };

  let targetMs = utcGuess - getOffsetMs(utcGuess);
  targetMs = utcGuess - getOffsetMs(targetMs);

  const result = new Date(targetMs);
  return Number.isNaN(result.getTime()) ? null : result.toISOString();
}

/**
 * Formats a UTC ISO timestamp as `YYYY-MM-DDTHH:mm` in `timeZone`
 * for pre-populating native `datetime-local` inputs.
 */
export function utcIsoToWallClock(utcIso: string, timeZone: string): string {
  const parsed = new Date(utcIso);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  const safeTz = resolveSafeEventTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(parsed);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  const rawHour = get("hour");
  const hour = rawHour === "24" ? "00" : rawHour;

  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

/**
 * Form-level schema validating native `datetime-local` inputs together with
 * the chosen IANA timezone.
 */
export const eventFormClientSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Event name must be at least 2 characters.")
      .max(
        MAX_EVENT_NAME_LENGTH,
        `Event name must be ${MAX_EVENT_NAME_LENGTH} characters or fewer.`
      ),
    category: z
      .string()
      .trim()
      .min(2, "Event category is required (at least 2 characters).")
      .max(
        MAX_EVENT_CATEGORY_LENGTH,
        `Category must be ${MAX_EVENT_CATEGORY_LENGTH} characters or fewer.`
      ),
    description: z
      .string()
      .trim()
      .max(
        MAX_EVENT_DESCRIPTION_LENGTH,
        `Description must be ${MAX_EVENT_DESCRIPTION_LENGTH} characters or fewer.`
      ),
    timezone: z
      .string()
      .trim()
      .min(1, "Event timezone is required.")
      .refine(isValidIanaTimeZone, "Select a valid IANA timezone."),
    startLocal: z.string().trim().min(1, "Start date and time are required."),
    endLocal: z.string().trim().min(1, "End date and time are required."),
    eventMode: z.enum(["offline", "online"]),
    venueName: z
      .string()
      .trim()
      .max(
        MAX_VENUE_NAME_LENGTH,
        `Venue name must be ${MAX_VENUE_NAME_LENGTH} characters or fewer.`
      ),
    venueAddress: z
      .string()
      .trim()
      .max(
        MAX_VENUE_ADDRESS_LENGTH,
        `Venue address must be ${MAX_VENUE_ADDRESS_LENGTH} characters or fewer.`
      ),
    onlineMeetingUrl: z
      .string()
      .trim()
      .max(
        MAX_MEETING_OR_VIDEO_URL_LENGTH,
        `Meeting URL must be ${MAX_MEETING_OR_VIDEO_URL_LENGTH} characters or fewer.`
      ),
    promoVideoUrl: z
      .string()
      .trim()
      .max(
        MAX_MEETING_OR_VIDEO_URL_LENGTH,
        `Video URL must be ${MAX_MEETING_OR_VIDEO_URL_LENGTH} characters or fewer.`
      ),
    organizerName: z
      .string()
      .trim()
      .min(2, "Organizer name must be at least 2 characters.")
      .max(120, "Organizer name must be 120 characters or fewer."),
    organizerEmail: z
      .string()
      .trim()
      .min(1, "Organizer email is required.")
      .email("Enter a valid organizer email address."),
    organizerPhone: z
      .string()
      .trim()
      .max(24, "Phone number must be 24 characters or fewer.")
      .refine(
        (value) =>
          value.length === 0 ||
          (ORGANIZER_PHONE_REGEX.test(value) &&
            value.replace(/\D/g, "").length >= 7),
        "Enter a valid organizer phone number or leave blank."
      ),
    maxCapacity: z
      .string()
      .trim()
      .min(1, "Maximum capacity is required.")
      .refine((val) => /^\d+$/.test(val), "Capacity must be a whole number.")
      .refine((val) => {
        const parsed = Number(val);
        return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= MAX_PG_INTEGER;
      }, `Maximum capacity must be between 1 and ${MAX_PG_INTEGER.toLocaleString()}.`),
  })
  .superRefine((data, ctx) => {
    const startIso = wallClockToUtcIso(data.startLocal, data.timezone);
    if (!startIso) {
      ctx.addIssue({
        code: "custom",
        path: ["startLocal"],
        message: "Enter a valid start date and time.",
      });
    }

    const endIso = wallClockToUtcIso(data.endLocal, data.timezone);
    if (!endIso) {
      ctx.addIssue({
        code: "custom",
        path: ["endLocal"],
        message: "Enter a valid end date and time.",
      });
    }

    if (startIso && endIso && new Date(endIso) <= new Date(startIso)) {
      ctx.addIssue({
        code: "custom",
        path: ["endLocal"],
        message: "End date and time must be after the start date and time.",
      });
    }

    if (data.eventMode === "offline") {
      if (data.venueName.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["venueName"],
          message: "Venue name is required for in-person events.",
        });
      }
      if (data.venueAddress.trim().length < 4) {
        ctx.addIssue({
          code: "custom",
          path: ["venueAddress"],
          message: "Venue address is required for in-person events.",
        });
      }
    }

    if (
      data.eventMode === "online" &&
      data.onlineMeetingUrl.trim().length > 0 &&
      !isSafeHttpUrl(data.onlineMeetingUrl)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["onlineMeetingUrl"],
        message: "Enter a valid https:// or http:// online meeting link.",
      });
    }

    if (data.promoVideoUrl.trim().length > 0) {
      const parsedVideo = parsePromoVideoEmbed(data.promoVideoUrl);
      if (!parsedVideo.ok) {
        ctx.addIssue({
          code: "custom",
          path: ["promoVideoUrl"],
          message: parsedVideo.error,
        });
      }
    }
  });

export type EventFormValues = z.infer<typeof eventFormClientSchema>;

/**
 * Server-action payload schema validating UTC timestamps and normalized fields.
 */
export const eventServerPayloadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Event name must be at least 2 characters.")
      .max(MAX_EVENT_NAME_LENGTH),
    category: z
      .string()
      .trim()
      .min(2, "Event category is required.")
      .max(MAX_EVENT_CATEGORY_LENGTH),
    description: z
      .string()
      .trim()
      .max(MAX_EVENT_DESCRIPTION_LENGTH)
      .nullable()
      .optional(),
    startAt: z
      .string()
      .datetime({ offset: true, message: "Invalid start timestamp." }),
    endAt: z
      .string()
      .datetime({ offset: true, message: "Invalid end timestamp." }),
    timezone: z
      .string()
      .trim()
      .min(1)
      .refine(isValidIanaTimeZone, "Invalid event timezone."),
    eventMode: z.enum(["offline", "online"]),
    venueName: z.string().trim().max(MAX_VENUE_NAME_LENGTH).nullable().optional(),
    venueAddress: z
      .string()
      .trim()
      .max(MAX_VENUE_ADDRESS_LENGTH)
      .nullable()
      .optional(),
    onlineMeetingUrl: z
      .string()
      .trim()
      .max(MAX_MEETING_OR_VIDEO_URL_LENGTH)
      .refine(
        (value) => value.length === 0 || isSafeHttpUrl(value),
        "Enter a valid https:// or http:// online meeting link."
      )
      .nullable()
      .optional(),
    promoVideoUrl: z
      .string()
      .trim()
      .max(MAX_MEETING_OR_VIDEO_URL_LENGTH)
      .refine(
        (value) => value.length === 0 || parsePromoVideoEmbed(value).ok,
        "Enter a valid YouTube or Vimeo video URL."
      )
      .nullable()
      .optional(),
    galleryPaths: z
      .array(z.string().trim().min(1))
      .max(
        MAX_EVENT_GALLERY_IMAGES,
        `You can upload at most ${MAX_EVENT_GALLERY_IMAGES} gallery images.`
      )
      .optional(),
    organizerName: z.string().trim().min(2).max(120),
    organizerEmail: z.string().trim().email("Enter a valid organizer email."),
    organizerPhone: z.string().trim().max(24).nullable().optional(),
    maxCapacity: z
      .number()
      .int()
      .min(1, "Maximum capacity must be at least 1.")
      .max(MAX_PG_INTEGER),
    bannerPath: z.string().trim().nullable().optional(),
    logoPath: z.string().trim().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (new Date(data.endAt) <= new Date(data.startAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["endAt"],
        message: "End date and time must be after start date and time.",
      });
    }

    if (data.eventMode === "offline") {
      if (!data.venueName || data.venueName.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["venueName"],
          message: "Venue name is required for offline events.",
        });
      }
      if (!data.venueAddress || data.venueAddress.trim().length < 4) {
        ctx.addIssue({
          code: "custom",
          path: ["venueAddress"],
          message: "Venue address is required for offline events.",
        });
      }
    }
  });

export type EventServerPayload = z.infer<typeof eventServerPayloadSchema>;
