import { z } from "zod";
import {
  BUILDER_FONT_KEYS,
  PAGE_BUILDER_TEMPLATE_KEY,
  PAGE_BUILDER_TEMPLATE_KEYS,
  type AboutSectionContent,
  type BuilderEventContext,
  type BuilderFontKey,
  type BuilderSection,
  type BuilderSectionType,
  type BuilderTemplateKey,
  type BuilderThemeConfig,
  type ContactSectionContent,
  type FaqsSectionContent,
  type ScheduleSectionContent,
  type SpeakersSectionContent,
  type SponsorsSectionContent,
  type VenueSectionContent,
} from "@/types/page-builder";

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE_REGEX = /^\+?[0-9\s\-()]{7,24}$/;

export const MAX_PAGE_HEADING_LENGTH = 140;
export const MAX_PAGE_DESCRIPTION_LENGTH = 600;
export const MAX_HIGHLIGHT_LENGTH = 120;
export const MAX_PAGE_HIGHLIGHTS = 12;
export const MAX_PAGE_SECTIONS = 20;
export const MAX_SECTION_TITLE_LENGTH = 80;
export const MAX_ABOUT_HIGHLIGHTS = 10;
export const MAX_SCHEDULE_ITEMS = 40;
export const MAX_SPEAKER_ITEMS = 30;
export const MAX_SPONSOR_ITEMS = 30;
export const MAX_FAQ_ITEMS = 30;

export const DEFAULT_THEME_COLORS = {
  primaryColor: "#172338",
  accentColor: "#465BC5",
  backgroundColor: "#FAF8F4",
  textColor: "#10192A",
} as const;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_REGEX.test(value.trim());
}

export function normalizeHexColor(
  value: unknown,
  fallback: string
): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_REGEX.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function isSafeHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function hexToLinearLuminance(hex: string): number {
  const clean = HEX_COLOR_REGEX.test(hex.trim()) ? hex.trim().slice(1) : "172338";
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;

  const toLinear = (channel: number) =>
    channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;

  return (
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
  );
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = hexToLinearLuminance(hexA);
  const lumB = hexToLinearLuminance(hexB);
  const brighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (brighter + 0.05) / (darker + 0.05);
}

export function getReadableForeground(backgroundHex: string): string {
  return hexToLinearLuminance(backgroundHex) > 0.36 ? "#10192A" : "#FAF8F4";
}

const safeOptionalUrlSchema = z
  .string()
  .trim()
  .max(500, "URL must be 500 characters or fewer.")
  .refine(
    isSafeHttpUrl,
    "Enter a valid http:// or https:// URL (or leave blank)."
  );

const nullableMediaPathSchema = z
  .string()
  .trim()
  .max(500)
  .nullable();

const hexColorSchema = z
  .string()
  .trim()
  .regex(HEX_COLOR_REGEX, "Color must be a valid 6-digit hex value (e.g. #172338).");

export const builderThemeSchema = z.object({
  primaryColor: hexColorSchema,
  accentColor: hexColorSchema,
  backgroundColor: hexColorSchema,
  textColor: hexColorSchema,
  fontFamily: z.enum(BUILDER_FONT_KEYS),
  heroHeading: z
    .string()
    .trim()
    .max(
      MAX_PAGE_HEADING_LENGTH,
      `Hero heading must be ${MAX_PAGE_HEADING_LENGTH} characters or fewer.`
    ),
  heroDescription: z
    .string()
    .trim()
    .max(
      MAX_PAGE_DESCRIPTION_LENGTH,
      `Hero description must be ${MAX_PAGE_DESCRIPTION_LENGTH} characters or fewer.`
    ),
  bannerPath: nullableMediaPathSchema,
});

const itemIdSchema = z
  .string()
  .trim()
  .min(1, "Item identifier is required.")
  .max(80);

export const aboutContentSchema = z.object({
  heading: z
    .string()
    .trim()
    .min(2, "About heading must be at least 2 characters.")
    .max(120, "About heading must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(3000, "About description must be 3,000 characters or fewer."),
  imagePath: nullableMediaPathSchema,
  highlights: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Highlight cannot be empty.")
        .max(MAX_HIGHLIGHT_LENGTH, `Highlight must be ${MAX_HIGHLIGHT_LENGTH} characters or fewer.`)
    )
    .max(MAX_ABOUT_HIGHLIGHTS, `Maximum ${MAX_ABOUT_HIGHLIGHTS} highlights allowed.`),
});

export const scheduleItemSchema = z.object({
  id: itemIdSchema,
  title: z
    .string()
    .trim()
    .min(1, "Schedule item title is required.")
    .max(120, "Schedule title must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(600, "Schedule description must be 600 characters or fewer."),
  dateLabel: z
    .string()
    .trim()
    .max(60, "Date label must be 60 characters or fewer."),
  startTime: z
    .string()
    .trim()
    .max(30, "Start time must be 30 characters or fewer."),
  endTime: z
    .string()
    .trim()
    .max(30, "End time must be 30 characters or fewer."),
  location: z
    .string()
    .trim()
    .max(120, "Location must be 120 characters or fewer."),
  speakerRef: z
    .string()
    .trim()
    .max(120, "Speaker reference must be 120 characters or fewer."),
});

export const scheduleContentSchema = z.object({
  subtitle: z
    .string()
    .trim()
    .max(300, "Schedule subtitle must be 300 characters or fewer."),
  items: z
    .array(scheduleItemSchema)
    .max(MAX_SCHEDULE_ITEMS, `Maximum ${MAX_SCHEDULE_ITEMS} schedule items allowed.`),
});

export const speakerItemSchema = z.object({
  id: itemIdSchema,
  name: z
    .string()
    .trim()
    .min(1, "Speaker name is required.")
    .max(100, "Speaker name must be 100 characters or fewer."),
  role: z
    .string()
    .trim()
    .max(120, "Designation/role must be 120 characters or fewer."),
  bio: z
    .string()
    .trim()
    .max(600, "Biography must be 600 characters or fewer."),
  imagePath: nullableMediaPathSchema,
  profileUrl: safeOptionalUrlSchema,
});

export const speakersContentSchema = z.object({
  subtitle: z
    .string()
    .trim()
    .max(300, "Speakers subtitle must be 300 characters or fewer."),
  items: z
    .array(speakerItemSchema)
    .max(MAX_SPEAKER_ITEMS, `Maximum ${MAX_SPEAKER_ITEMS} speakers allowed.`),
});

export const sponsorItemSchema = z.object({
  id: itemIdSchema,
  name: z
    .string()
    .trim()
    .min(1, "Sponsor name is required.")
    .max(100, "Sponsor name must be 100 characters or fewer."),
  tier: z
    .string()
    .trim()
    .max(60, "Sponsor tier must be 60 characters or fewer."),
  logoPath: nullableMediaPathSchema,
  websiteUrl: safeOptionalUrlSchema,
});

export const sponsorsContentSchema = z.object({
  subtitle: z
    .string()
    .trim()
    .max(300, "Sponsors subtitle must be 300 characters or fewer."),
  items: z
    .array(sponsorItemSchema)
    .max(MAX_SPONSOR_ITEMS, `Maximum ${MAX_SPONSOR_ITEMS} sponsors allowed.`),
});

export const venueContentSchema = z.object({
  venueName: z
    .string()
    .trim()
    .max(160, "Venue name must be 160 characters or fewer."),
  address: z
    .string()
    .trim()
    .max(300, "Address must be 300 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(1000, "Venue description must be 1,000 characters or fewer."),
  imagePath: nullableMediaPathSchema,
  mapUrl: safeOptionalUrlSchema,
});

export const faqItemSchema = z.object({
  id: itemIdSchema,
  question: z
    .string()
    .trim()
    .min(1, "FAQ question is required.")
    .max(240, "FAQ question must be 240 characters or fewer."),
  answer: z
    .string()
    .trim()
    .min(1, "FAQ answer is required.")
    .max(1200, "FAQ answer must be 1,200 characters or fewer."),
});

export const faqsContentSchema = z.object({
  subtitle: z
    .string()
    .trim()
    .max(300, "FAQs subtitle must be 300 characters or fewer."),
  items: z
    .array(faqItemSchema)
    .max(MAX_FAQ_ITEMS, `Maximum ${MAX_FAQ_ITEMS} FAQs allowed.`),
});

export const contactContentSchema = z.object({
  heading: z
    .string()
    .trim()
    .min(2, "Contact heading must be at least 2 characters.")
    .max(120, "Contact heading must be 120 characters or fewer."),
  contactName: z
    .string()
    .trim()
    .max(120, "Contact name must be 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .max(160, "Contact email must be 160 characters or fewer.")
    .refine(
      (value) => value.length === 0 || z.string().email().safeParse(value).success,
      "Enter a valid contact email address or leave blank."
    ),
  phone: z
    .string()
    .trim()
    .max(24, "Phone must be 24 characters or fewer.")
    .refine(
      (value) =>
        value.length === 0 ||
        (PHONE_REGEX.test(value) && value.replace(/\D/g, "").length >= 7),
      "Enter a valid phone number or leave blank."
    ),
  websiteUrl: safeOptionalUrlSchema,
  socialUrl: safeOptionalUrlSchema,
});

const baseSectionSchema = {
  id: z.string().trim().min(1).max(80),
  title: z
    .string()
    .trim()
    .min(1, "Section title is required.")
    .max(
      MAX_SECTION_TITLE_LENGTH,
      `Section title must be ${MAX_SECTION_TITLE_LENGTH} characters or fewer.`
    ),
  sortOrder: z.number().int().min(0).max(100),
  isVisible: z.boolean(),
};

export const builderSectionSchema = z.discriminatedUnion("sectionType", [
  z.object({
    ...baseSectionSchema,
    sectionType: z.literal("about"),
    content: aboutContentSchema,
  }),
  z.object({
    ...baseSectionSchema,
    sectionType: z.literal("schedule"),
    content: scheduleContentSchema,
  }),
  z.object({
    ...baseSectionSchema,
    sectionType: z.literal("speakers"),
    content: speakersContentSchema,
  }),
  z.object({
    ...baseSectionSchema,
    sectionType: z.literal("sponsors"),
    content: sponsorsContentSchema,
  }),
  z.object({
    ...baseSectionSchema,
    sectionType: z.literal("venue"),
    content: venueContentSchema,
  }),
  z.object({
    ...baseSectionSchema,
    sectionType: z.literal("faqs"),
    content: faqsContentSchema,
  }),
  z.object({
    ...baseSectionSchema,
    sectionType: z.literal("contact"),
    content: contactContentSchema,
  }),
]);

export function normalizeBuilderTemplateKey(
  rawTemplateKey: unknown
): BuilderTemplateKey {
  if (
    typeof rawTemplateKey === "string" &&
    PAGE_BUILDER_TEMPLATE_KEYS.includes(rawTemplateKey as BuilderTemplateKey)
  ) {
    return rawTemplateKey as BuilderTemplateKey;
  }
  return PAGE_BUILDER_TEMPLATE_KEY;
}

export const saveLandingPageSchema = z.object({
  eventId: z.string().regex(UUID_REGEX, "Invalid event identifier."),
  pageId: z.string().regex(UUID_REGEX, "Invalid page identifier."),
  templateKey: z.enum(PAGE_BUILDER_TEMPLATE_KEYS),
  heading: z
    .string()
    .trim()
    .min(2, "Page heading must be at least 2 characters.")
    .max(
      MAX_PAGE_HEADING_LENGTH,
      `Page heading must be ${MAX_PAGE_HEADING_LENGTH} characters or fewer.`
    ),
  description: z
    .string()
    .trim()
    .max(
      MAX_PAGE_DESCRIPTION_LENGTH,
      `Page subtitle/description must be ${MAX_PAGE_DESCRIPTION_LENGTH} characters or fewer.`
    ),
  highlights: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Highlight cannot be empty.")
        .max(
          MAX_HIGHLIGHT_LENGTH,
          `Each highlight must be ${MAX_HIGHLIGHT_LENGTH} characters or fewer.`
        )
    )
    .max(MAX_PAGE_HIGHLIGHTS, `Maximum ${MAX_PAGE_HIGHLIGHTS} highlights allowed.`),
  theme: builderThemeSchema,
  sections: z
    .array(builderSectionSchema)
    .max(MAX_PAGE_SECTIONS, `Maximum ${MAX_PAGE_SECTIONS} sections allowed.`),
});

export type SaveLandingPagePayload = z.infer<typeof saveLandingPageSchema>;

export function extractMediaPathsFromPageData(
  theme: Pick<BuilderThemeConfig, "bannerPath">,
  sections: BuilderSection[]
): string[] {
  const paths: string[] = [];

  if (theme.bannerPath) {
    paths.push(theme.bannerPath);
  }

  for (const section of sections) {
    switch (section.sectionType) {
      case "about":
        if (section.content.imagePath) paths.push(section.content.imagePath);
        break;
      case "speakers":
        for (const item of section.content.items) {
          if (item.imagePath) paths.push(item.imagePath);
        }
        break;
      case "sponsors":
        for (const item of section.content.items) {
          if (item.logoPath) paths.push(item.logoPath);
        }
        break;
      case "venue":
        if (section.content.imagePath) paths.push(section.content.imagePath);
        break;
      default:
        break;
    }
  }

  return Array.from(new Set(paths));
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function asStringArray(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .slice(0, limit);
}

export function normalizeBuilderTheme(
  rawTheme: unknown,
  fallbackEvent?: Pick<
    BuilderEventContext,
    "name" | "description" | "eventBannerPath"
  >
): BuilderThemeConfig {
  const rec = asRecord(rawTheme);
  const rawFont = rec.fontFamily;
  const fontFamily: BuilderFontKey = BUILDER_FONT_KEYS.includes(
    rawFont as BuilderFontKey
  )
    ? (rawFont as BuilderFontKey)
    : "manrope";

  const hasExplicitBanner = Object.prototype.hasOwnProperty.call(
    rec,
    "bannerPath"
  );

  return {
    primaryColor: normalizeHexColor(
      rec.primaryColor,
      DEFAULT_THEME_COLORS.primaryColor
    ),
    accentColor: normalizeHexColor(
      rec.accentColor,
      DEFAULT_THEME_COLORS.accentColor
    ),
    backgroundColor: normalizeHexColor(
      rec.backgroundColor,
      DEFAULT_THEME_COLORS.backgroundColor
    ),
    textColor: normalizeHexColor(rec.textColor, DEFAULT_THEME_COLORS.textColor),
    fontFamily,
    heroHeading: asString(rec.heroHeading, fallbackEvent?.name ?? ""),
    heroDescription: asString(
      rec.heroDescription,
      fallbackEvent?.description ?? ""
    ),
    bannerPath: hasExplicitBanner
      ? asNullableString(rec.bannerPath)
      : fallbackEvent?.eventBannerPath ?? null,
  };
}

export function normalizeBuilderSection(rawRow: {
  id: string;
  section_type: string;
  title: string;
  sort_order: number;
  is_visible: boolean;
  content: unknown;
}): BuilderSection | null {
  const rec = asRecord(rawRow.content);
  const sectionType = rawRow.section_type as BuilderSectionType;
  const base = {
    id: rawRow.id,
    title: rawRow.title,
    sortOrder: rawRow.sort_order,
    isVisible: rawRow.is_visible,
  };

  switch (sectionType) {
    case "about": {
      const content: AboutSectionContent = {
        heading: asString(rec.heading, rawRow.title),
        description: asString(rec.description),
        imagePath: asNullableString(rec.imagePath),
        highlights: asStringArray(rec.highlights, MAX_ABOUT_HIGHLIGHTS),
      };
      return { ...base, sectionType: "about", content };
    }
    case "schedule": {
      const rawItems = Array.isArray(rec.items) ? rec.items : [];
      const content: ScheduleSectionContent = {
        subtitle: asString(rec.subtitle),
        items: rawItems.slice(0, MAX_SCHEDULE_ITEMS).map((item, idx) => {
          const obj = asRecord(item);
          return {
            id: asString(obj.id, `schedule-${idx + 1}`),
            title: asString(obj.title),
            description: asString(obj.description),
            dateLabel: asString(obj.dateLabel),
            startTime: asString(obj.startTime),
            endTime: asString(obj.endTime),
            location: asString(obj.location),
            speakerRef: asString(obj.speakerRef),
          };
        }),
      };
      return { ...base, sectionType: "schedule", content };
    }
    case "speakers": {
      const rawItems = Array.isArray(rec.items) ? rec.items : [];
      const content: SpeakersSectionContent = {
        subtitle: asString(rec.subtitle),
        items: rawItems.slice(0, MAX_SPEAKER_ITEMS).map((item, idx) => {
          const obj = asRecord(item);
          return {
            id: asString(obj.id, `speaker-${idx + 1}`),
            name: asString(obj.name),
            role: asString(obj.role),
            bio: asString(obj.bio),
            imagePath: asNullableString(obj.imagePath),
            profileUrl: asString(obj.profileUrl),
          };
        }),
      };
      return { ...base, sectionType: "speakers", content };
    }
    case "sponsors": {
      const rawItems = Array.isArray(rec.items) ? rec.items : [];
      const content: SponsorsSectionContent = {
        subtitle: asString(rec.subtitle),
        items: rawItems.slice(0, MAX_SPONSOR_ITEMS).map((item, idx) => {
          const obj = asRecord(item);
          return {
            id: asString(obj.id, `sponsor-${idx + 1}`),
            name: asString(obj.name),
            tier: asString(obj.tier),
            logoPath: asNullableString(obj.logoPath),
            websiteUrl: asString(obj.websiteUrl),
          };
        }),
      };
      return { ...base, sectionType: "sponsors", content };
    }
    case "venue": {
      const content: VenueSectionContent = {
        venueName: asString(rec.venueName),
        address: asString(rec.address),
        description: asString(rec.description),
        imagePath: asNullableString(rec.imagePath),
        mapUrl: asString(rec.mapUrl),
      };
      return { ...base, sectionType: "venue", content };
    }
    case "faqs": {
      const rawItems = Array.isArray(rec.items) ? rec.items : [];
      const content: FaqsSectionContent = {
        subtitle: asString(rec.subtitle),
        items: rawItems.slice(0, MAX_FAQ_ITEMS).map((item, idx) => {
          const obj = asRecord(item);
          return {
            id: asString(obj.id, `faq-${idx + 1}`),
            question: asString(obj.question),
            answer: asString(obj.answer),
          };
        }),
      };
      return { ...base, sectionType: "faqs", content };
    }
    case "contact": {
      const content: ContactSectionContent = {
        heading: asString(rec.heading, rawRow.title),
        contactName: asString(rec.contactName),
        email: asString(rec.email),
        phone: asString(rec.phone),
        websiteUrl: asString(rec.websiteUrl),
        socialUrl: asString(rec.socialUrl),
      };
      return { ...base, sectionType: "contact", content };
    }
    default:
      return null;
  }
}
