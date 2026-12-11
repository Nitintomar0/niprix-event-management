export const EVENT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MIN_EVENT_SLUG_LENGTH = 3;
export const MAX_EVENT_SLUG_LENGTH = 80;

/**
 * Reserved route & platform segments rejected as event slugs to prevent URL
 * collisions and confusing public links.
 */
export const RESERVED_EVENT_SLUGS = new Set([
  "api",
  "auth",
  "dashboard",
  "event",
  "events",
  "login",
  "signup",
  "register",
  "onboarding",
  "settings",
  "participants",
  "admin",
  "niprix",
  "new",
  "edit",
  "publish",
  "preview",
  "not-found",
  "robots",
  "sitemap",
  "favicon",
  "static",
  "assets",
  "public",
]);

/**
 * Normalizes organizer slug input into lowercase hyphen-separated format.
 */
export function normalizeEventSlug(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

export type SlugValidationResult =
  | { ok: true; slug: string }
  | { ok: false; error: string };

/**
 * Validates that an event slug satisfies length, character format, and reserved
 * route constraints without mutating a valid slug unexpectedly.
 */
export function validateEventSlug(rawSlug: string): SlugValidationResult {
  const trimmed = rawSlug.trim().toLowerCase();

  if (!trimmed) {
    return { ok: false, error: "Event URL slug is required." };
  }

  if (trimmed.length < MIN_EVENT_SLUG_LENGTH) {
    return {
      ok: false,
      error: `Event URL slug must be at least ${MIN_EVENT_SLUG_LENGTH} characters.`,
    };
  }

  if (trimmed.length > MAX_EVENT_SLUG_LENGTH) {
    return {
      ok: false,
      error: `Event URL slug must be ${MAX_EVENT_SLUG_LENGTH} characters or fewer.`,
    };
  }

  if (!EVENT_SLUG_REGEX.test(trimmed)) {
    return {
      ok: false,
      error:
        "Slug must use lowercase letters, numbers, and single hyphens between words (no spaces or special characters).",
    };
  }

  if (RESERVED_EVENT_SLUGS.has(trimmed)) {
    return {
      ok: false,
      error: `"${trimmed}" is a reserved platform keyword and cannot be used as an event URL.`,
    };
  }

  return { ok: true, slug: trimmed };
}

/**
 * Resolves the configured public application origin from standard environment
 * variables without inventing a production domain.
 */
export function getConfiguredSiteOrigin(): string | null {
  const explicitOrigin =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim();

  if (explicitOrigin) {
    try {
      const parsed = new URL(explicitOrigin);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      return null;
    }
  }

  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelHost) {
    try {
      const parsed = new URL(
        vercelHost.startsWith("http") ? vercelHost : `https://${vercelHost}`
      );
      return parsed.origin;
    } catch {
      return null;
    }
  }

  return null;
}

export function buildPublicEventPath(slug: string): string {
  return `/event/${slug}`;
}

export function buildPublicEventUrl(
  slug: string,
  origin?: string | null
): string {
  const path = buildPublicEventPath(slug);
  return origin ? `${origin.replace(/\/+$/, "")}${path}` : path;
}
