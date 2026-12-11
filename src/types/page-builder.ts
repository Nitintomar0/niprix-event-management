import type { EventCoverTheme } from "@/types/dashboard";

export const PAGE_BUILDER_TEMPLATE_KEY = "niprix-modern" as const;

export const PAGE_BUILDER_TEMPLATE_KEYS = [
  "niprix-modern",
  "creative-festival",
  "minimal-professional",
] as const;

export type BuilderTemplateKey = (typeof PAGE_BUILDER_TEMPLATE_KEYS)[number];

export interface PageBuilderTemplateDefinition {
  key: BuilderTemplateKey;
  name: string;
  tagline: string;
  description: string;
  heroLayout: "split-spotlight" | "festival-banner" | "minimal-editorial";
  recommendedPaletteId: string;
}

export const PAGE_BUILDER_TEMPLATES: readonly PageBuilderTemplateDefinition[] = [
  {
    key: "niprix-modern",
    name: "Modern Conference",
    tagline: "Structured executive hero & conference cards",
    description:
      "Deep navy gradient showcase with floating schedule spotlight, dual-column registration grid, and elevated section containers.",
    heroLayout: "split-spotlight",
    recommendedPaletteId: "niprix-navy",
  },
  {
    key: "creative-festival",
    name: "Creative Festival",
    tagline: "Expressive gradient showcase & energetic visuals",
    description:
      "Full-bleed vibrant hero frame, bold display typography, spotlight cards, and expressive showcase surfaces built for festivals and launches.",
    heroLayout: "festival-banner",
    recommendedPaletteId: "royal-indigo",
  },
  {
    key: "minimal-professional",
    name: "Minimal Professional",
    tagline: "Clean editorial spacing & restrained clarity",
    description:
      "High-contrast editorial canvas with crisp hairline borders, compact header block, and distraction-free registration flow.",
    heroLayout: "minimal-editorial",
    recommendedPaletteId: "slate-editorial",
  },
] as const;

export const BUILDER_SECTION_TYPES = [
  "about",
  "schedule",
  "speakers",
  "sponsors",
  "venue",
  "faqs",
  "contact",
] as const;

export type BuilderSectionType = (typeof BUILDER_SECTION_TYPES)[number];

export const BUILDER_FONT_KEYS = [
  "manrope",
  "dm-sans",
  "instrument-serif",
] as const;

export type BuilderFontKey = (typeof BUILDER_FONT_KEYS)[number];

export interface BuilderThemeConfig {
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: BuilderFontKey;
  heroHeading: string;
  heroDescription: string;
  bannerPath: string | null;
}

export interface AboutSectionContent {
  heading: string;
  description: string;
  imagePath: string | null;
  highlights: string[];
}

export interface ScheduleItem {
  id: string;
  title: string;
  description: string;
  dateLabel: string;
  startTime: string;
  endTime: string;
  location: string;
  speakerRef: string;
}

export interface ScheduleSectionContent {
  subtitle: string;
  items: ScheduleItem[];
}

export interface SpeakerItem {
  id: string;
  name: string;
  role: string;
  bio: string;
  imagePath: string | null;
  profileUrl: string;
}

export interface SpeakersSectionContent {
  subtitle: string;
  items: SpeakerItem[];
}

export interface SponsorItem {
  id: string;
  name: string;
  tier: string;
  logoPath: string | null;
  websiteUrl: string;
}

export interface SponsorsSectionContent {
  subtitle: string;
  items: SponsorItem[];
}

export interface VenueSectionContent {
  venueName: string;
  address: string;
  description: string;
  imagePath: string | null;
  mapUrl: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqsSectionContent {
  subtitle: string;
  items: FaqItem[];
}

export interface ContactSectionContent {
  heading: string;
  contactName: string;
  email: string;
  phone: string;
  websiteUrl: string;
  socialUrl: string;
}

export type SectionContentByType = {
  about: AboutSectionContent;
  schedule: ScheduleSectionContent;
  speakers: SpeakersSectionContent;
  sponsors: SponsorsSectionContent;
  venue: VenueSectionContent;
  faqs: FaqsSectionContent;
  contact: ContactSectionContent;
};

export type BuilderSection =
  | {
      id: string;
      sectionType: "about";
      title: string;
      sortOrder: number;
      isVisible: boolean;
      content: AboutSectionContent;
    }
  | {
      id: string;
      sectionType: "schedule";
      title: string;
      sortOrder: number;
      isVisible: boolean;
      content: ScheduleSectionContent;
    }
  | {
      id: string;
      sectionType: "speakers";
      title: string;
      sortOrder: number;
      isVisible: boolean;
      content: SpeakersSectionContent;
    }
  | {
      id: string;
      sectionType: "sponsors";
      title: string;
      sortOrder: number;
      isVisible: boolean;
      content: SponsorsSectionContent;
    }
  | {
      id: string;
      sectionType: "venue";
      title: string;
      sortOrder: number;
      isVisible: boolean;
      content: VenueSectionContent;
    }
  | {
      id: string;
      sectionType: "faqs";
      title: string;
      sortOrder: number;
      isVisible: boolean;
      content: FaqsSectionContent;
    }
  | {
      id: string;
      sectionType: "contact";
      title: string;
      sortOrder: number;
      isVisible: boolean;
      content: ContactSectionContent;
    };

export interface BuilderEventContext {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationLogoUrl: string | null;
  name: string;
  slug: string;
  description: string | null;
  category: string;
  startAt: string;
  endAt: string;
  timezone: string;
  dateLabel: string;
  timeLabel: string;
  eventMode: "online" | "offline";
  venueName: string | null;
  venueAddress: string | null;
  onlineMeetingUrl?: string | null;
  promoVideoUrl?: string | null;
  galleryItems?: Array<{ path: string; url: string }>;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string | null;
  eventBannerPath: string | null;
  eventBannerUrl: string | null;
  eventLogoUrl: string | null;
  maxCapacity: number;
  status: "draft" | "published" | "cancelled";
  coverTheme: EventCoverTheme;
}

export interface BuilderPageState {
  pageId: string;
  templateKey: string;
  heading: string;
  description: string;
  highlights: string[];
  theme: BuilderThemeConfig;
  sections: BuilderSection[];
}

export type BuilderSelectionTarget =
  | { kind: "page" }
  | { kind: "appearance" }
  | { kind: "section"; sectionId: string };
