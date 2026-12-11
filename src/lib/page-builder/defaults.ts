import {
  DEFAULT_THEME_COLORS,
} from "@/lib/page-builder/validation";
import {
  BUILDER_SECTION_TYPES,
  type BuilderEventContext,
  type BuilderFontKey,
  type BuilderSection,
  type BuilderSectionType,
  type BuilderThemeConfig,
} from "@/types/page-builder";

export interface BuilderFontOption {
  key: BuilderFontKey;
  label: string;
  description: string;
  cssFamily: string;
}

export const BUILDER_FONT_OPTIONS: BuilderFontOption[] = [
  {
    key: "manrope",
    label: "Manrope",
    description: "Crisp geometric sans-serif for modern SaaS clarity",
    cssFamily: "var(--font-manrope), var(--font-dm-sans), sans-serif",
  },
  {
    key: "dm-sans",
    label: "DM Sans",
    description: "Clean editorial body and balanced optical proportions",
    cssFamily: "var(--font-dm-sans), sans-serif",
  },
  {
    key: "instrument-serif",
    label: "Instrument Serif",
    description: "Refined serif display headlines paired with DM Sans body",
    cssFamily: "var(--font-instrument-serif), Georgia, serif",
  },
];

export function getBuilderFontCss(key: BuilderFontKey): string {
  return (
    BUILDER_FONT_OPTIONS.find((item) => item.key === key)?.cssFamily ??
    "var(--font-manrope), var(--font-dm-sans), sans-serif"
  );
}

export interface ColorPreset {
  id: string;
  label: string;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
}

export const BUILDER_COLOR_PRESETS: ColorPreset[] = [
  {
    id: "niprix-midnight",
    label: "NIPRIX Midnight & Cobalt",
    primaryColor: "#172338",
    accentColor: "#465BC5",
    backgroundColor: "#FAF8F4",
    textColor: "#10192A",
  },
  {
    id: "editorial-coral",
    label: "Warm Ivory & Coral",
    primaryColor: "#1B2A44",
    accentColor: "#C77B59",
    backgroundColor: "#FBF9F5",
    textColor: "#172338",
  },
  {
    id: "sapphire-clean",
    label: "Crisp White & Sapphire",
    primaryColor: "#10192A",
    accentColor: "#1D4ED8",
    backgroundColor: "#FFFFFF",
    textColor: "#10192A",
  },
];

export interface SectionMetadata {
  type: BuilderSectionType;
  label: string;
  defaultTitle: string;
  description: string;
}

export const SECTION_METADATA: Record<BuilderSectionType, SectionMetadata> = {
  about: {
    type: "about",
    label: "About",
    defaultTitle: "About the Event",
    description: "Editorial overview, supporting photograph, and key takeaways",
  },
  schedule: {
    type: "schedule",
    label: "Schedule",
    defaultTitle: "Event Schedule",
    description: "Timed agenda sessions, locations, and speaker attributions",
  },
  speakers: {
    type: "speakers",
    label: "Speakers",
    defaultTitle: "Speakers & Guests",
    description: "Featured presenters with portrait photos, roles, and bios",
  },
  sponsors: {
    type: "sponsors",
    label: "Sponsors",
    defaultTitle: "Sponsors & Partners",
    description: "Partner logos, sponsorship tiers, and external links",
  },
  venue: {
    type: "venue",
    label: "Venue",
    defaultTitle: "Venue & Location",
    description: "Location details, venue photo, and interactive map link",
  },
  faqs: {
    type: "faqs",
    label: "FAQs",
    defaultTitle: "Frequently Asked Questions",
    description: "Expandable attendee questions and answers",
  },
  contact: {
    type: "contact",
    label: "Contact",
    defaultTitle: "Organizer Contact",
    description: "Direct organizer inquiry details and website/social links",
  },
};

export function createDefaultThemeConfig(
  event: Pick<BuilderEventContext, "name" | "description" | "eventBannerPath">
): BuilderThemeConfig {
  return {
    primaryColor: DEFAULT_THEME_COLORS.primaryColor,
    accentColor: DEFAULT_THEME_COLORS.accentColor,
    backgroundColor: DEFAULT_THEME_COLORS.backgroundColor,
    textColor: DEFAULT_THEME_COLORS.textColor,
    fontFamily: "manrope",
    heroHeading: event.name,
    heroDescription: event.description ?? "",
    bannerPath: event.eventBannerPath ?? null,
  };
}

export function createSectionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sec-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultSection(
  sectionType: BuilderSectionType,
  sortOrder: number,
  event: Pick<
    BuilderEventContext,
    | "name"
    | "description"
    | "eventMode"
    | "venueName"
    | "venueAddress"
    | "organizerName"
    | "organizerEmail"
    | "organizerPhone"
  >,
  id: string = createSectionId()
): BuilderSection {
  const defaultTitle = SECTION_METADATA[sectionType].defaultTitle;

  switch (sectionType) {
    case "about":
      return {
        id,
        sectionType: "about",
        title: defaultTitle,
        sortOrder,
        isVisible: true,
        content: {
          heading: defaultTitle,
          description: event.description ?? "",
          imagePath: null,
          highlights: [],
        },
      };
    case "schedule":
      return {
        id,
        sectionType: "schedule",
        title: defaultTitle,
        sortOrder,
        isVisible: true,
        content: {
          subtitle: "Explore the sessions and key milestones planned for attendees.",
          items: [],
        },
      };
    case "speakers":
      return {
        id,
        sectionType: "speakers",
        title: defaultTitle,
        sortOrder,
        isVisible: true,
        content: {
          subtitle: "Meet the speakers and contributors joining the program.",
          items: [],
        },
      };
    case "sponsors":
      return {
        id,
        sectionType: "sponsors",
        title: defaultTitle,
        sortOrder,
        isVisible: true,
        content: {
          subtitle: "Organizations supporting and partnering on this event.",
          items: [],
        },
      };
    case "venue":
      return {
        id,
        sectionType: "venue",
        title: defaultTitle,
        sortOrder,
        isVisible: true,
        content: {
          venueName:
            event.eventMode === "online"
              ? "Online Live Broadcast"
              : event.venueName ?? "",
          address:
            event.eventMode === "online" ? "" : event.venueAddress ?? "",
          description:
            event.eventMode === "online"
              ? "Join remotely from any modern browser. Access instructions will be shared with registered attendees."
              : "",
          imagePath: null,
          mapUrl: "",
        },
      };
    case "faqs":
      return {
        id,
        sectionType: "faqs",
        title: defaultTitle,
        sortOrder,
        isVisible: true,
        content: {
          subtitle: "Helpful answers for prospective and confirmed attendees.",
          items: [],
        },
      };
    case "contact":
      return {
        id,
        sectionType: "contact",
        title: defaultTitle,
        sortOrder,
        isVisible: true,
        content: {
          heading: "Questions? Get in touch",
          contactName: event.organizerName,
          email: event.organizerEmail,
          phone: event.organizerPhone ?? "",
          websiteUrl: "",
          socialUrl: "",
        },
      };
  }
}

export function createDefaultInitialSections(
  event: Pick<
    BuilderEventContext,
    | "name"
    | "description"
    | "eventMode"
    | "venueName"
    | "venueAddress"
    | "organizerName"
    | "organizerEmail"
    | "organizerPhone"
  >
): BuilderSection[] {
  return BUILDER_SECTION_TYPES.map((type, index) =>
    createDefaultSection(type, index, event)
  );
}
