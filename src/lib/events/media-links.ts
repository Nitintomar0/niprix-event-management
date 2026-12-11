export const MAX_EVENT_GALLERY_IMAGES = 8;
export const MAX_MEETING_OR_VIDEO_URL_LENGTH = 500;

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID_REGEX = /^[0-9]{6,12}$/;

/**
 * Checks that a URL uses an explicit HTTP(S) origin with no embedded credentials
 * and no unsafe scheme (`javascript:`, `data:`, `vbscript:`, etc.).
 */
export function isSafeHttpUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_MEETING_OR_VIDEO_URL_LENGTH) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export type PromoVideoParseResult =
  | {
      ok: true;
      provider: "youtube" | "vimeo";
      videoId: string;
      embedUrl: string;
      canonicalUrl: string;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Strictly parses an allowlisted YouTube or Vimeo video URL into a safe,
 * privacy-enhanced embed URL. Rejects arbitrary URLs to prevent unsafe iframe embeds.
 */
export function parsePromoVideoEmbed(
  rawUrl: string | null | undefined
): PromoVideoParseResult {
  if (!rawUrl || typeof rawUrl !== "string" || !rawUrl.trim()) {
    return { ok: false, error: "No promotional video URL provided." };
  }

  const trimmed = rawUrl.trim();
  if (!isSafeHttpUrl(trimmed)) {
    return {
      ok: false,
      error: "Promotional video URL must be a valid https:// or http:// link.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: "Promotional video URL could not be parsed.",
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const segments = parsed.pathname.split("/").filter(Boolean);

  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    let candidateId: string | null = null;
    if (parsed.pathname === "/watch") {
      candidateId = parsed.searchParams.get("v");
    } else if (
      (segments[0] === "embed" ||
        segments[0] === "shorts" ||
        segments[0] === "live") &&
      segments[1]
    ) {
      candidateId = segments[1];
    }

    if (candidateId && YOUTUBE_ID_REGEX.test(candidateId)) {
      return {
        ok: true,
        provider: "youtube",
        videoId: candidateId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${candidateId}?rel=0`,
        canonicalUrl: `https://www.youtube.com/watch?v=${candidateId}`,
      };
    }

    return {
      ok: false,
      error:
        "Enter a specific YouTube watch, share (youtu.be), or embed URL with a valid video ID.",
    };
  }

  if (host === "youtu.be") {
    const candidateId = segments[0] ?? "";
    if (YOUTUBE_ID_REGEX.test(candidateId)) {
      return {
        ok: true,
        provider: "youtube",
        videoId: candidateId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${candidateId}?rel=0`,
        canonicalUrl: `https://www.youtube.com/watch?v=${candidateId}`,
      };
    }
    return {
      ok: false,
      error: "Enter a valid youtu.be video URL.",
    };
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const candidateId = [...segments]
      .reverse()
      .find((segment) => VIMEO_ID_REGEX.test(segment));
    if (candidateId) {
      return {
        ok: true,
        provider: "vimeo",
        videoId: candidateId,
        embedUrl: `https://player.vimeo.com/video/${candidateId}`,
        canonicalUrl: `https://vimeo.com/${candidateId}`,
      };
    }
    return {
      ok: false,
      error: "Enter a valid Vimeo video URL (for example, https://vimeo.com/123456789).",
    };
  }

  return {
    ok: false,
    error: "Promotional videos currently support YouTube or Vimeo URLs.",
  };
}

export function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
    if (cleaned.length >= MAX_EVENT_GALLERY_IMAGES) break;
  }
  return cleaned;
}
