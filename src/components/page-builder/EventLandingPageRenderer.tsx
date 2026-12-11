"use client";

import { useState } from "react";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  HelpCircle,
  Images,
  Mail,
  MapPin,
  Phone,
  PlayCircle,
  Sparkles,
  Ticket,
  Users,
  Video,
  X,
} from "lucide-react";
import { getBuilderFontCss } from "@/lib/page-builder/defaults";
import {
  getReadableForeground,
  normalizeBuilderTemplateKey,
} from "@/lib/page-builder/validation";
import { isSafeHttpUrl, parsePromoVideoEmbed } from "@/lib/events/media-links";
import { DynamicRegistrationForm } from "@/components/registration-form/DynamicRegistrationForm";
import { PAGE_BUILDER_TEMPLATES } from "@/types/page-builder";
import type {
  BuilderEventContext,
  BuilderPageState,
  BuilderSection,
} from "@/types/page-builder";
import type { RegistrationFormDefinition } from "@/types/registration-form";
import type {
  TicketAvailabilityStatus,
  TicketCategoryAvailability,
} from "@/types/tickets";
import { cn } from "@/lib/utils";

const PASS_STATUS_LABEL: Record<TicketAvailabilityStatus, string> = {
  open: "Available",
  not_started: "Opening Soon",
  closed: "Window Closed",
  sold_out: "Sold Out",
  disabled: "Unavailable",
  event_closed: "Event Closed",
};

interface EventLandingPageRendererProps {
  event: BuilderEventContext;
  page: BuilderPageState;
  mediaUrlMap: Record<string, string>;
  registrationForm?: RegistrationFormDefinition | null;
  ticketPreview?: TicketCategoryAvailability[];
  renderMode?: "preview" | "public";
  publicStatusLabel?: string;
  publicCtaLabel?: string;
  registrationSlot?: React.ReactNode;
  reportTriggerSlot?: React.ReactNode;
  viewportMode?: "desktop" | "mobile";
  className?: string;
}

function hasRenderablePublicSectionContent(
  section: BuilderSection,
  mediaUrlMap: Record<string, string>
): boolean {
  switch (section.sectionType) {
    case "about":
      return (
        section.content.description.trim().length > 0 ||
        section.content.highlights.length > 0 ||
        Boolean(section.content.imagePath && mediaUrlMap[section.content.imagePath])
      );
    case "schedule":
    case "speakers":
    case "sponsors":
    case "faqs":
      return section.content.items.length > 0;
    case "venue":
      return true;
    case "contact":
      return Boolean(
        section.content.contactName.trim() ||
          section.content.email.trim() ||
          section.content.phone.trim() ||
          section.content.websiteUrl.trim() ||
          section.content.socialUrl.trim()
      );
    default:
      return true;
  }
}

export function EventLandingPageRenderer({
  event,
  page,
  mediaUrlMap,
  registrationForm,
  ticketPreview = [],
  renderMode = "preview",
  publicStatusLabel,
  publicCtaLabel,
  registrationSlot,
  reportTriggerSlot,
  viewportMode = "desktop",
  className,
}: EventLandingPageRendererProps) {
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({});
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const isMobile = viewportMode === "mobile";

  const activeTemplateKey = normalizeBuilderTemplateKey(page.templateKey);
  const activeTemplateMeta =
    PAGE_BUILDER_TEMPLATES.find((item) => item.key === activeTemplateKey) ??
    PAGE_BUILDER_TEMPLATES[0];

  const isFestivalTemplate = activeTemplateKey === "creative-festival";
  const isMinimalTemplate = activeTemplateKey === "minimal-professional";

  const galleryItems = event.galleryItems ?? [];
  const promoVideoUrlRaw = event.promoVideoUrl?.trim() || "";
  const promoVideoParsed = promoVideoUrlRaw
    ? parsePromoVideoEmbed(promoVideoUrlRaw)
    : null;
  const safePromoFallbackHref =
    promoVideoUrlRaw && isSafeHttpUrl(promoVideoUrlRaw)
      ? promoVideoUrlRaw
      : null;
  const safeOnlineMeetingUrl =
    event.eventMode === "online" && isSafeHttpUrl(event.onlineMeetingUrl)
      ? event.onlineMeetingUrl!.trim()
      : null;

  const { theme } = page;
  const primaryFg = getReadableForeground(theme.primaryColor);
  const accentFg = getReadableForeground(theme.accentColor);
  const isDarkCanvas = getReadableForeground(theme.backgroundColor) === "#FAF8F4";
  const cardSurfaceStyle = {
    backgroundColor: isDarkCanvas
      ? "rgba(255, 255, 255, 0.08)"
      : "rgba(255, 255, 255, 0.88)",
    borderColor: isDarkCanvas
      ? "rgba(255, 255, 255, 0.16)"
      : "rgba(16, 25, 42, 0.10)",
  };
  const subtleSurfaceStyle = {
    backgroundColor: isDarkCanvas
      ? "rgba(255, 255, 255, 0.04)"
      : "rgba(16, 25, 42, 0.025)",
    borderColor: isDarkCanvas
      ? "rgba(255, 255, 255, 0.14)"
      : "rgba(16, 25, 42, 0.10)",
  };
  const headingFontCss = getBuilderFontCss(theme.fontFamily);

  const heroTitle =
    theme.heroHeading.trim() || page.heading.trim() || event.name;
  const heroSubtitle =
    theme.heroDescription.trim() ||
    page.description.trim() ||
    event.description ||
    "";

  const bannerUrl = theme.bannerPath
    ? mediaUrlMap[theme.bannerPath] ?? null
    : null;

  const visibleSections = page.sections.filter((section) => {
    if (!section.isVisible) return false;
    if (renderMode === "public") {
      return hasRenderablePublicSectionContent(section, mediaUrlMap);
    }
    return true;
  });

  const toggleFaq = (faqId: string) => {
    setOpenFaqIds((prev) => ({
      ...prev,
      [faqId]: !prev[faqId],
    }));
  };

  const renderSectionContent = (section: BuilderSection) => {
    switch (section.sectionType) {
      case "about": {
        const imageUrl = section.content.imagePath
          ? mediaUrlMap[section.content.imagePath] ?? null
          : null;
        const hasBody =
          section.content.description.trim().length > 0 ||
          section.content.highlights.length > 0 ||
          Boolean(imageUrl);

        if (!hasBody) {
          return (
            <p className="rounded-xl border border-dashed border-black/15 px-4 py-6 text-sm opacity-70">
              Add an event overview, supporting photograph, or key takeaways in
              the editor to populate this section.
            </p>
          );
        }

        return (
          <div
            className={cn(
              "grid gap-6 items-start",
              imageUrl && !isMobile ? "md:grid-cols-12" : "grid-cols-1"
            )}
          >
            <div className={cn(imageUrl && !isMobile ? "md:col-span-7" : "")}>
              <h3
                className="text-xl font-semibold tracking-tight sm:text-2xl"
                style={{ fontFamily: headingFontCss }}
              >
                {section.content.heading || section.title}
              </h3>
              {section.content.description.trim() && (
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed opacity-85">
                  {section.content.description}
                </p>
              )}
              {section.content.highlights.length > 0 && (
                <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
                  {section.content.highlights.map((item, idx) => (
                    <li
                      key={`${section.id}-hl-${idx}`}
                      className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed"
                      style={subtleSurfaceStyle}
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: theme.accentColor }}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {imageUrl && (
              <div
                className={cn(
                  "overflow-hidden rounded-2xl border border-black/10 bg-black/5",
                  !isMobile && "md:col-span-5"
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt={section.content.heading || section.title}
                  className="aspect-[4/3] h-full w-full object-cover"
                />
              </div>
            )}
          </div>
        );
      }

      case "schedule": {
        return (
          <div className="space-y-5">
            {section.content.subtitle.trim() && (
              <p className="max-w-2xl text-sm opacity-75">
                {section.content.subtitle}
              </p>
            )}

            {section.content.items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-black/15 px-4 py-6 text-sm opacity-70">
                No schedule sessions added yet. Add sessions in the Schedule
                editor to display your agenda timeline.
              </p>
            ) : (
              <div className="space-y-3">
                {section.content.items.map((item) => {
                  const timeWindow = [item.startTime, item.endTime]
                    .filter((t) => t.trim().length > 0)
                    .join(" – ");
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border p-4 shadow-[0_1px_2px_rgba(16,25,42,0.04)]"
                      style={cardSurfaceStyle}
                    >
                      <div
                        className={cn(
                          "flex flex-col gap-2",
                          !isMobile && "sm:flex-row sm:items-start sm:justify-between"
                        )}
                      >
                        <div className="space-y-1">
                          <h4 className="text-sm font-semibold">
                            {item.title || "Untitled session"}
                          </h4>
                          {item.description.trim() && (
                            <p className="text-xs leading-relaxed opacity-75">
                              {item.description}
                            </p>
                          )}
                        </div>
                        {(item.dateLabel.trim() || timeWindow) && (
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-[11px] font-medium">
                            {item.dateLabel.trim() && (
                              <span
                                className="rounded-md px-2 py-0.5"
                                style={{
                                  backgroundColor: `${theme.accentColor}1A`,
                                  color: theme.accentColor,
                                }}
                              >
                                {item.dateLabel}
                              </span>
                            )}
                            {timeWindow && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-black/10 px-2 py-0.5 tabular-nums opacity-80">
                                <Clock className="h-3 w-3" />
                                {timeWindow}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {(item.location.trim() || item.speakerRef.trim()) && (
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-black/5 pt-2.5 text-[11px] opacity-75">
                          {item.location.trim() && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {item.location}
                            </span>
                          )}
                          {item.speakerRef.trim() && (
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {item.speakerRef}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case "speakers": {
        return (
          <div className="space-y-5">
            {section.content.subtitle.trim() && (
              <p className="max-w-2xl text-sm opacity-75">
                {section.content.subtitle}
              </p>
            )}

            {section.content.items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-black/15 px-4 py-6 text-sm opacity-70">
                No speakers added yet. Add speaker profiles in the editor to
                highlight guests and presenters.
              </p>
            ) : (
              <div
                className={cn(
                  "grid gap-4",
                  isMobile ? "grid-cols-1" : "sm:grid-cols-2"
                )}
              >
                {section.content.items.map((speaker) => {
                  const avatarUrl = speaker.imagePath
                    ? mediaUrlMap[speaker.imagePath] ?? null
                    : null;
                  const initials = (speaker.name || "SP")
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() ?? "")
                    .join("");

                  return (
                    <div
                      key={speaker.id}
                      className="flex flex-col justify-between rounded-2xl border p-4 shadow-[0_1px_2px_rgba(16,25,42,0.04)]"
                      style={cardSurfaceStyle}
                    >
                      <div className="flex items-start gap-3.5">
                        {avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatarUrl}
                            alt={speaker.name || "Speaker"}
                            className="h-14 w-14 shrink-0 rounded-xl border border-black/10 object-cover"
                          />
                        ) : (
                          <span
                            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-sm font-semibold"
                            style={{
                              backgroundColor: theme.primaryColor,
                              color: primaryFg,
                            }}
                          >
                            {initials || "SP"}
                          </span>
                        )}

                        <div className="min-w-0">
                          <h4 className="truncate text-sm font-semibold">
                            {speaker.name || "Unnamed Speaker"}
                          </h4>
                          {speaker.role.trim() && (
                            <p
                              className="mt-0.5 text-xs font-medium"
                              style={{ color: theme.accentColor }}
                            >
                              {speaker.role}
                            </p>
                          )}
                          {speaker.bio.trim() && (
                            <p className="mt-2 text-xs leading-relaxed opacity-80">
                              {speaker.bio}
                            </p>
                          )}
                        </div>
                      </div>

                      {speaker.profileUrl.trim() && (
                        <div className="mt-3 border-t border-black/5 pt-2.5">
                          <a
                            href={speaker.profileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                            style={{ color: theme.accentColor }}
                          >
                            View profile
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case "sponsors": {
        return (
          <div className="space-y-5">
            {section.content.subtitle.trim() && (
              <p className="max-w-2xl text-sm opacity-75">
                {section.content.subtitle}
              </p>
            )}

            {section.content.items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-black/15 px-4 py-6 text-sm opacity-70">
                No sponsors added yet. Add partner logos, tiers, and links in
                the Sponsors editor.
              </p>
            ) : (
              <div
                className={cn(
                  "grid gap-3.5",
                  isMobile ? "grid-cols-1" : "sm:grid-cols-2 lg:grid-cols-3"
                )}
              >
                {section.content.items.map((sponsor) => {
                  const logoUrl = sponsor.logoPath
                    ? mediaUrlMap[sponsor.logoPath] ?? null
                    : null;

                  return (
                    <div
                      key={sponsor.id}
                      className="flex flex-col justify-between rounded-xl border p-4"
                      style={cardSurfaceStyle}
                    >
                      <div className="space-y-3">
                        <div className="flex h-16 items-center justify-center rounded-lg border border-black/5 bg-black/[0.02] px-3">
                          {logoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={logoUrl}
                              alt={`${sponsor.name || "Sponsor"} logo`}
                              className="max-h-11 max-w-full object-contain"
                            />
                          ) : (
                            <span className="text-xs font-semibold opacity-60">
                              {sponsor.name || "Partner"}
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold">
                              {sponsor.name || "Unnamed Sponsor"}
                            </p>
                            {sponsor.tier.trim() && (
                              <span
                                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                                style={{
                                  backgroundColor: `${theme.accentColor}1A`,
                                  color: theme.accentColor,
                                }}
                              >
                                {sponsor.tier}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {sponsor.websiteUrl.trim() && (
                        <a
                          href={sponsor.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-flex items-center gap-1 text-xs font-medium hover:underline"
                          style={{ color: theme.accentColor }}
                        >
                          Visit website
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case "venue": {
        const venueImageUrl = section.content.imagePath
          ? mediaUrlMap[section.content.imagePath] ?? null
          : null;
        const venueTitle =
          section.content.venueName.trim() ||
          (event.eventMode === "online"
            ? "Online Broadcast Event"
            : event.venueName || "Venue Details Pending");
        const venueAddr =
          section.content.address.trim() || event.venueAddress || "";

        return (
          <div
            className={cn(
              "grid gap-5 rounded-2xl border p-5",
              venueImageUrl && !isMobile ? "md:grid-cols-12" : "grid-cols-1"
            )}
            style={cardSurfaceStyle}
          >
            <div
              className={cn(
                "space-y-3",
                venueImageUrl && !isMobile ? "md:col-span-7" : ""
              )}
            >
              <div className="inline-flex items-center gap-1.5 rounded-full border border-black/10 px-2.5 py-1 text-[11px] font-semibold">
                {event.eventMode === "online" ? (
                  <Globe
                    className="h-3.5 w-3.5"
                    style={{ color: theme.accentColor }}
                  />
                ) : (
                  <MapPin
                    className="h-3.5 w-3.5"
                    style={{ color: theme.accentColor }}
                  />
                )}
                <span>
                  {event.eventMode === "online"
                    ? "Virtual Format"
                    : "In-Person Venue"}
                </span>
              </div>

              <h3
                className="text-lg font-semibold"
                style={{ fontFamily: headingFontCss }}
              >
                {venueTitle}
              </h3>

              {venueAddr && (
                <p className="text-xs font-medium opacity-75">{venueAddr}</p>
              )}

              {section.content.description.trim() && (
                <p className="whitespace-pre-line text-xs leading-relaxed opacity-80">
                  {section.content.description}
                </p>
              )}

              {event.eventMode === "offline" && section.content.mapUrl.trim() && (
                <div className="pt-1">
                  <a
                    href={section.content.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: theme.accentColor,
                      color: accentFg,
                    }}
                  >
                    Open map &amp; directions
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}

              {safeOnlineMeetingUrl && (
                <div className="pt-1">
                  <a
                    href={safeOnlineMeetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: theme.accentColor,
                      color: accentFg,
                    }}
                  >
                    Join Online Session
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>

            {venueImageUrl && (
              <div
                className={cn(
                  "overflow-hidden rounded-xl border border-black/10 bg-black/5",
                  !isMobile && "md:col-span-5"
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={venueImageUrl}
                  alt={venueTitle}
                  className="aspect-[4/3] h-full w-full object-cover"
                />
              </div>
            )}
          </div>
        );
      }

      case "faqs": {
        return (
          <div className="space-y-4">
            {section.content.subtitle.trim() && (
              <p className="max-w-2xl text-sm opacity-75">
                {section.content.subtitle}
              </p>
            )}

            {section.content.items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-black/15 px-4 py-6 text-sm opacity-70">
                No FAQs added yet. Add common attendee questions and answers in
                the FAQs editor.
              </p>
            ) : (
              <div
                className="divide-y divide-black/10 overflow-hidden rounded-xl border"
                style={cardSurfaceStyle}
              >
                {section.content.items.map((faq) => {
                  const isOpen = Boolean(openFaqIds[faq.id]);
                  return (
                    <div key={faq.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleFaq(faq.id)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-medium transition-colors hover:bg-black/[0.02] cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <HelpCircle
                            className="h-4 w-4 shrink-0"
                            style={{ color: theme.accentColor }}
                          />
                          <span>{faq.question || "Untitled question"}</span>
                        </span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 shrink-0 opacity-60 transition-transform",
                            isOpen && "rotate-180"
                          )}
                        />
                      </button>
                      {isOpen && (
                        <div className="border-t border-black/5 bg-black/[0.015] px-4 py-3 text-xs leading-relaxed opacity-85 whitespace-pre-line">
                          {faq.answer || "No answer added yet."}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case "contact": {
        const contactName =
          section.content.contactName.trim() || event.organizerName;
        const email = section.content.email.trim() || event.organizerEmail;
        const phone = section.content.phone.trim() || event.organizerPhone || "";

        return (
          <div
            className="rounded-2xl p-6 shadow-sm"
            style={{
              backgroundColor: theme.primaryColor,
              color: primaryFg,
            }}
          >
            <div
              className={cn(
                "flex flex-col gap-5",
                !isMobile && "sm:flex-row sm:items-start sm:justify-between"
              )}
            >
              <div className="space-y-2">
                <h3
                  className="text-lg font-semibold"
                  style={{ fontFamily: headingFontCss }}
                >
                  {section.content.heading || section.title}
                </h3>
                <p className="text-xs opacity-80">
                  Hosted by <strong>{event.organizationName}</strong>
                  {contactName ? ` · Contact: ${contactName}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5 text-xs">
                {email && (
                  <a
                    href={`mailto:${email}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-medium transition-colors hover:bg-white/20"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {email}
                  </a>
                )}
                {phone && (
                  <a
                    href={`tel:${phone}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-medium transition-colors hover:bg-white/20"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {phone}
                  </a>
                )}
                {section.content.websiteUrl.trim() && (
                  <a
                    href={section.content.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-medium transition-colors hover:bg-white/20"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Website
                  </a>
                )}
                {section.content.socialUrl.trim() && (
                  <a
                    href={section.content.socialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-medium transition-colors hover:bg-white/20"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Social
                  </a>
                )}
              </div>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div
      className={cn(
        "min-h-full w-full overflow-hidden rounded-2xl border border-black/10 shadow-[0_8px_30px_rgba(16,25,42,0.08)]",
        className
      )}
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
      }}
    >
      {/* Template Hero & Branding Header */}
      {isMinimalTemplate ? (
        <header
          className="border-b border-t-4"
          style={{
            borderTopColor: theme.accentColor,
            borderBottomColor: isDarkCanvas
              ? "rgba(255, 255, 255, 0.14)"
              : "rgba(16, 25, 42, 0.10)",
          }}
        >
          <div
            className={cn(
              "mx-auto max-w-4xl space-y-6",
              isMobile ? "px-5 py-7" : "px-8 py-10"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {event.organizationLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={event.organizationLogoUrl}
                    alt={event.organizationName}
                    className="h-8 w-8 shrink-0 rounded-lg border border-black/10 bg-white object-contain p-0.5"
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                    style={{
                      backgroundColor: theme.primaryColor,
                      color: primaryFg,
                    }}
                  >
                    {event.organizationName.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="truncate text-xs font-semibold tracking-wide opacity-85">
                  {event.organizationName}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                {renderMode === "public" && publicStatusLabel && (
                  <span
                    className="rounded-full px-2.5 py-0.5 font-semibold"
                    style={{
                      backgroundColor: theme.accentColor,
                      color: accentFg,
                    }}
                  >
                    {publicStatusLabel}
                  </span>
                )}
                <span className="rounded-full border border-current/15 px-2.5 py-0.5 opacity-80">
                  {event.category}
                </span>
                <span className="rounded-full border border-current/15 px-2.5 py-0.5 opacity-80">
                  {event.eventMode === "online" ? "Online" : "In-Person"}
                </span>
              </div>
            </div>

            <div
              className={cn(
                "grid gap-6 items-center",
                bannerUrl && !isMobile ? "md:grid-cols-12" : "grid-cols-1"
              )}
            >
              <div className={cn("space-y-3", bannerUrl && !isMobile && "md:col-span-7")}>
                {page.heading.trim() &&
                  theme.heroHeading.trim() &&
                  page.heading.trim() !== theme.heroHeading.trim() && (
                    <p
                      className="text-[11px] font-semibold uppercase tracking-[0.14em]"
                      style={{ color: theme.accentColor }}
                    >
                      {page.heading}
                    </p>
                  )}

                <h1
                  className={cn(
                    "font-semibold leading-[1.1] tracking-tight",
                    isMobile ? "text-2xl" : "text-3xl sm:text-4xl"
                  )}
                  style={{ fontFamily: headingFontCss }}
                >
                  {heroTitle}
                </h1>

                {heroSubtitle && (
                  <p className="text-sm leading-relaxed opacity-80 sm:text-base">
                    {heroSubtitle}
                  </p>
                )}
              </div>

              {bannerUrl && (
                <div
                  className={cn(
                    "overflow-hidden rounded-2xl border border-current/10",
                    !isMobile && "md:col-span-5"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bannerUrl}
                    alt={`${heroTitle} banner`}
                    className="aspect-[16/10] w-full object-cover"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 border-t border-current/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs opacity-85">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {event.dateLabel} · {event.timeLabel}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {event.eventMode === "online" ? (
                    <Globe className="h-3.5 w-3.5" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" />
                  )}
                  {event.eventMode === "online"
                    ? "Online Event"
                    : event.venueName || "Venue TBD"}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users className="h-3.5 w-3.5" />
                  Capacity {event.maxCapacity.toLocaleString()}
                </span>
              </div>

              <a
                href="#preview-registration"
                className="inline-flex shrink-0 items-center justify-center rounded-lg px-4 py-2 text-xs font-semibold shadow-sm transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: theme.primaryColor,
                  color: primaryFg,
                }}
              >
                {renderMode === "public"
                  ? publicCtaLabel ?? "View Registration Details"
                  : registrationForm
                    ? "Preview Registration Form"
                    : "Registration Opens on Publish"}
              </a>
            </div>
          </div>
        </header>
      ) : (
        <header
          className="relative overflow-hidden"
          style={{
            backgroundColor: theme.primaryColor,
            color: primaryFg,
            backgroundImage:
              isFestivalTemplate && !bannerUrl
                ? `linear-gradient(135deg, ${theme.primaryColor} 0%, ${theme.accentColor} 78%, ${theme.primaryColor} 100%)`
                : undefined,
          }}
        >
          {bannerUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bannerUrl}
                alt={`${heroTitle} banner`}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background: isFestivalTemplate
                    ? `linear-gradient(135deg, ${theme.primaryColor}D9 0%, ${theme.accentColor}99 55%, ${theme.primaryColor}EE 100%)`
                    : `linear-gradient(180deg, ${theme.primaryColor}CC 0%, ${theme.primaryColor}EE 100%)`,
                }}
              />
            </>
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage: isFestivalTemplate
                  ? `radial-gradient(circle at 18% 20%, rgba(255,255,255,0.28) 0%, transparent 45%), radial-gradient(circle at 85% 75%, ${theme.accentColor} 0%, transparent 55%)`
                  : `radial-gradient(circle at 80% 20%, ${theme.accentColor} 0%, transparent 55%)`,
              }}
            />
          )}

          <div
            className={cn(
              "relative z-10 mx-auto max-w-4xl",
              isMobile ? "px-5 py-7" : isFestivalTemplate ? "px-8 py-12" : "px-8 py-10"
            )}
          >
            {/* Top Brand Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {event.organizationLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={event.organizationLogoUrl}
                    alt={event.organizationName}
                    className="h-8 w-8 shrink-0 rounded-lg border border-white/20 bg-white object-contain p-0.5"
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                    style={{
                      backgroundColor: theme.accentColor,
                      color: accentFg,
                    }}
                  >
                    {event.organizationName.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="truncate text-xs font-semibold tracking-wide opacity-90">
                  {event.organizationName}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {renderMode === "public" && publicStatusLabel && (
                  <span className="rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                    {publicStatusLabel}
                  </span>
                )}
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium">
                  {event.category}
                </span>
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium">
                  {event.eventMode === "online" ? "Online" : "In-Person"}
                </span>
              </div>
            </div>

            {/* Hero Copy (Split conference layout vs festival center spotlight) */}
            <div
              className={cn(
                "mt-7 gap-6",
                !isMobile && !isFestivalTemplate
                  ? "grid md:grid-cols-12 md:items-end"
                  : "space-y-4 text-left"
              )}
            >
              <div
                className={cn(
                  "space-y-3",
                  !isMobile && !isFestivalTemplate
                    ? "md:col-span-8"
                    : "max-w-2xl"
                )}
              >
                {page.heading.trim() &&
                  theme.heroHeading.trim() &&
                  page.heading.trim() !== theme.heroHeading.trim() && (
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] opacity-80">
                      {page.heading}
                    </p>
                  )}

                <h1
                  className={cn(
                    "font-semibold leading-tight tracking-tight",
                    isFestivalTemplate
                      ? isMobile
                        ? "text-3xl font-bold"
                        : "text-4xl sm:text-5xl font-bold"
                      : isMobile
                        ? "text-2xl"
                        : "text-3xl sm:text-4xl"
                  )}
                  style={{ fontFamily: headingFontCss }}
                >
                  {heroTitle}
                </h1>

                {heroSubtitle && (
                  <p className="text-sm leading-relaxed opacity-90 sm:text-base">
                    {heroSubtitle}
                  </p>
                )}
              </div>

              {!isMobile && !isFestivalTemplate && (
                <div className="md:col-span-4 rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-xs space-y-2 text-xs">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] opacity-75">
                    Event Snapshot
                  </p>
                  <p className="font-semibold leading-snug">
                    {event.dateLabel}
                  </p>
                  <p className="opacity-85">{event.timeLabel}</p>
                  <p className="border-t border-white/15 pt-2 opacity-90">
                    {event.eventMode === "online"
                      ? "Hosted Online"
                      : event.venueName || "Venue TBD"}
                  </p>
                </div>
              )}
            </div>

            {/* Event Logistics & Registration CTA */}
            <div className="mt-7 flex flex-col gap-4 border-t border-white/15 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs opacity-90">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {event.dateLabel} · {event.timeLabel}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  {event.eventMode === "online" ? (
                    <Globe className="h-3.5 w-3.5" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" />
                  )}
                  {event.eventMode === "online"
                    ? "Online Event"
                    : event.venueName || "Venue TBD"}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users className="h-3.5 w-3.5" />
                  Capacity {event.maxCapacity.toLocaleString()}
                </span>
              </div>

              <a
                href="#preview-registration"
                className={cn(
                  "inline-flex shrink-0 items-center justify-center px-4 py-2 text-xs font-semibold shadow-sm transition-opacity hover:opacity-90",
                  isFestivalTemplate ? "rounded-full px-5 py-2.5" : "rounded-lg"
                )}
                style={{
                  backgroundColor: theme.accentColor,
                  color: accentFg,
                }}
              >
                {renderMode === "public"
                  ? publicCtaLabel ?? "View Registration Details"
                  : registrationForm
                    ? "Preview Registration Form"
                    : "Registration Opens on Publish"}
              </a>
            </div>
          </div>
        </header>
      )}

      {/* Section Navigation Bar */}
      {visibleSections.length > 0 && (
        <nav
          aria-label="Event landing page sections"
          className="border-b border-black/10 bg-black/[0.02]"
        >
          <div
            className={cn(
              "mx-auto flex max-w-4xl items-center gap-2 overflow-x-auto py-2.5",
              isMobile ? "px-5" : "px-8"
            )}
          >
            {visibleSections.map((sec) => (
              <a
                key={sec.id}
                href={`#preview-sec-${sec.id}`}
                className="shrink-0 rounded-full border border-black/10 bg-white/75 px-3 py-1 text-[11px] font-medium transition-colors hover:bg-white"
              >
                {sec.title}
              </a>
            ))}
          </div>
        </nav>
      )}

      {/* Key Highlights Strip */}
      {page.highlights.length > 0 && (
        <section
          aria-label="Event highlights"
          className="border-b"
          style={subtleSurfaceStyle}
        >
          <div
            className={cn(
              "mx-auto max-w-4xl py-5",
              isMobile ? "px-5" : "px-8"
            )}
          >
            <div className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] opacity-70">
              <Sparkles
                className="h-3.5 w-3.5"
                style={{ color: theme.accentColor }}
              />
              Key Highlights
            </div>
            <div className="flex flex-wrap gap-2">
              {page.highlights.map((hl, idx) => (
                <span
                  key={`page-hl-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-[0_1px_2px_rgba(16,25,42,0.03)]"
                  style={cardSurfaceStyle}
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: theme.accentColor }}
                  />
                  {hl}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Dynamic Sections */}
      <main
        className={cn(
          "mx-auto max-w-4xl space-y-10",
          isMobile ? "px-5 py-7" : "px-8 py-10"
        )}
      >
        {visibleSections.length === 0 ? (
          renderMode === "preview" ? (
            <div className="rounded-2xl border border-dashed border-black/15 px-6 py-12 text-center">
              <p className="text-sm font-medium opacity-80">
                No visible sections configured yet.
              </p>
              <p className="mt-1 text-xs opacity-60">
                Add a section or toggle section visibility on from the Sections
                panel.
              </p>
            </div>
          ) : null
        ) : (
          visibleSections.map((section) => (
            <section
              key={section.id}
              id={`preview-sec-${section.id}`}
              className="scroll-mt-6 space-y-4"
            >
              {section.sectionType !== "contact" &&
                section.sectionType !== "about" && (
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-5 w-1 rounded-full"
                      style={{ backgroundColor: theme.accentColor }}
                    />
                    <h2
                      className="text-xl font-semibold tracking-tight sm:text-2xl"
                      style={{ fontFamily: headingFontCss }}
                    >
                      {section.title}
                    </h2>
                  </div>
                )}

              {renderSectionContent(section)}
            </section>
          ))
        )}

        {/* Event Promotional Video Showcase (YouTube / Vimeo Safe Embed) */}
        {(promoVideoParsed?.ok || safePromoFallbackHref) && (
          <section
            id="preview-promo-video"
            className="scroll-mt-6 space-y-4 border-t border-current/10 pt-8"
          >
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-5 w-1 rounded-full"
                style={{ backgroundColor: theme.accentColor }}
              />
              <h2
                className="flex items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl"
                style={{ fontFamily: headingFontCss }}
              >
                <Video className="h-5 w-5 opacity-75" />
                Event Video Preview
              </h2>
            </div>

            {promoVideoParsed?.ok ? (
              <div
                className={cn(
                  "overflow-hidden border shadow-sm",
                  isFestivalTemplate ? "rounded-3xl" : "rounded-2xl"
                )}
                style={cardSurfaceStyle}
              >
                <div className="aspect-video w-full bg-black">
                  <iframe
                    src={promoVideoParsed.embedUrl}
                    title={`${heroTitle} promotional video`}
                    className="h-full w-full border-0"
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </div>
            ) : (
              safePromoFallbackHref && (
                <div
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-5"
                  style={cardSurfaceStyle}
                >
                  <div className="flex items-center gap-3">
                    <PlayCircle
                      className="h-6 w-6 shrink-0"
                      style={{ color: theme.accentColor }}
                    />
                    <div>
                      <p className="text-sm font-semibold">
                        Watch Event Promotional Video
                      </p>
                      <p className="text-xs opacity-75">
                        Opens safely on an external video provider.
                      </p>
                    </div>
                  </div>
                  <a
                    href={safePromoFallbackHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: theme.accentColor,
                      color: accentFg,
                    }}
                  >
                    Watch Video
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )
            )}
          </section>
        )}

        {/* Event Photo Gallery Showcase + Interactive Lightbox */}
        {galleryItems.length > 0 && (
          <section
            id="preview-gallery"
            className="scroll-mt-6 space-y-4 border-t border-current/10 pt-8"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-5 w-1 rounded-full"
                  style={{ backgroundColor: theme.accentColor }}
                />
                <h2
                  className="flex items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl"
                  style={{ fontFamily: headingFontCss }}
                >
                  <Images className="h-5 w-5 opacity-75" />
                  Event Gallery
                </h2>
              </div>
              <span className="text-xs font-medium opacity-70 tabular-nums">
                {galleryItems.length}{" "}
                {galleryItems.length === 1 ? "photo" : "photos"}
              </span>
            </div>

            <div
              className={cn(
                "grid gap-3",
                isMobile ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
              )}
            >
              {galleryItems.map((item, idx) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  aria-label={`Open gallery photo ${idx + 1}`}
                  className={cn(
                    "group relative aspect-[4/3] overflow-hidden border bg-black/5 text-left transition-transform hover:-translate-y-0.5 cursor-pointer",
                    isFestivalTemplate ? "rounded-2xl" : "rounded-xl"
                  )}
                  style={cardSurfaceStyle}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={`${heroTitle} gallery photo ${idx + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Integrated Registration Form Preview (Part 8 Reusable Renderer) */}
        <section
          id="preview-registration"
          className="scroll-mt-6 space-y-4 border-t border-current/10 pt-8"
        >
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-5 w-1 rounded-full"
              style={{ backgroundColor: theme.accentColor }}
            />
            <h2
              className="text-xl font-semibold tracking-tight sm:text-2xl"
              style={{ fontFamily: headingFontCss }}
            >
              {renderMode === "public"
                ? "Passes & Attendee Registration"
                : "Attendee Registration"}
            </h2>
          </div>

          {renderMode === "public" && registrationSlot ? (
            registrationSlot
          ) : (
            <>
              {ticketPreview.length > 0 ? (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] opacity-70">
                Free Event Passes
              </p>
              <div
                className={cn(
                  "grid gap-3",
                  isMobile ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
                )}
              >
                {ticketPreview.map((ticket) => (
                  <div
                    key={ticket.categoryId}
                    className="flex flex-col justify-between gap-2 rounded-xl border p-4"
                    style={cardSurfaceStyle}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Ticket className="h-3.5 w-3.5 shrink-0 opacity-75" />
                          <h3 className="truncate text-sm font-semibold">
                            {ticket.name}
                          </h3>
                        </div>
                        {ticket.description && (
                          <p className="mt-1 text-xs leading-relaxed opacity-75">
                            {ticket.description}
                          </p>
                        )}
                      </div>
                      <span
                        className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: theme.primaryColor,
                          color: primaryFg,
                        }}
                      >
                        Free
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-current/10 pt-2 text-[11px] opacity-80">
                      <span className="tabular-nums">
                        {ticket.remainingSeats.toLocaleString()} of{" "}
                        {ticket.quantity.toLocaleString()} remaining
                      </span>
                      <span className="font-semibold">
                        {PASS_STATUS_LABEL[ticket.status]}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div
              className="rounded-xl border border-dashed px-4 py-3 text-xs opacity-75"
              style={subtleSurfaceStyle}
            >
              No active ticket categories configured yet. Use{" "}
              <strong>Tickets</strong> in the toolbar above to add free passes.
            </div>
          )}

          {registrationForm ? (
            <DynamicRegistrationForm
              form={registrationForm}
              mode="preview"
              viewportMode={viewportMode}
              themeColors={theme}
              headingFontCss={headingFontCss}
            />
          ) : (
            <div
              className="rounded-2xl border border-dashed px-5 py-6 text-center"
              style={subtleSurfaceStyle}
            >
              <p className="text-sm font-medium opacity-85">
                Custom Registration Form Not Configured Yet
              </p>
              <p className="mt-1 text-xs opacity-65">
                Open the Registration Form Builder from the toolbar above to
                configure your event&rsquo;s registration fields.
              </p>
            </div>
          )}
            </>
          )}
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-black/10 bg-black/[0.025] px-6 py-4 text-center text-[11px] opacity-75">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-2 sm:flex-row">
          <span>
            {renderMode === "public"
              ? `${event.organizationName} · Hosted with NIPRIX Event Management`
              : `${event.organizationName} · Template: ${activeTemplateMeta?.name ?? "Modern Conference"} · Powered by NIPRIX`}
          </span>
          {renderMode === "public" && reportTriggerSlot ? (
            <div>{reportTriggerSlot}</div>
          ) : null}
        </div>
      </footer>

      {/* Accessible Gallery Lightbox Modal */}
      {lightboxIndex !== null && galleryItems[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Event photo ${lightboxIndex + 1} of ${galleryItems.length}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-4xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-xs text-white/90">
              <span className="font-medium tabular-nums">
                Photo {lightboxIndex + 1} of {galleryItems.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close gallery viewer"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={galleryItems[lightboxIndex].url}
                alt={`${heroTitle} gallery photo ${lightboxIndex + 1}`}
                className="max-h-[75vh] w-full object-contain"
              />
            </div>

            {galleryItems.length > 1 && (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null
                        ? null
                        : (prev - 1 + galleryItems.length) % galleryItems.length
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null ? null : (prev + 1) % galleryItems.length
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
