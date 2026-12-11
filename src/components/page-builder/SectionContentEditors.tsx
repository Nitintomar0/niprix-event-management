"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from "lucide-react";
import { createSectionId } from "@/lib/page-builder/defaults";
import {
  MAX_ABOUT_HIGHLIGHTS,
  MAX_FAQ_ITEMS,
  MAX_HIGHLIGHT_LENGTH,
  MAX_SCHEDULE_ITEMS,
  MAX_SPEAKER_ITEMS,
  MAX_SPONSOR_ITEMS,
} from "@/lib/page-builder/validation";
import type {
  BuilderEventContext,
  BuilderSection,
  FaqItem,
  ScheduleItem,
  SpeakerItem,
  SponsorItem,
} from "@/types/page-builder";
import { BuilderImageUpload } from "@/components/page-builder/BuilderImageUpload";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface SectionContentEditorsProps {
  event: BuilderEventContext;
  section: BuilderSection;
  mediaUrlMap: Record<string, string>;
  onUpdateSection: (updated: BuilderSection) => void;
  onMediaUploaded: (path: string, publicUrl: string) => void;
  onTrackRemovedPath: (path: string) => void;
  onUploadingChange: (isUploading: boolean) => void;
}

const TEXTAREA_CLASS =
  "w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-ink-900 shadow-[var(--shadow-xs)] transition-colors placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function moveArrayItem<T>(items: T[], index: number, direction: "up" | "down"): T[] {
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= items.length) return items;
  const copy = [...items];
  const current = copy[index];
  const swap = copy[targetIndex];
  if (current === undefined || swap === undefined) return items;
  copy[index] = swap;
  copy[targetIndex] = current;
  return copy;
}

export function SectionContentEditors({
  event,
  section,
  mediaUrlMap,
  onUpdateSection,
  onMediaUploaded,
  onTrackRemovedPath,
  onUploadingChange,
}: SectionContentEditorsProps) {
  const [newAboutHighlight, setNewAboutHighlight] = useState("");

  switch (section.sectionType) {
    case "about": {
      const content = section.content;
      const updateAbout = (patch: Partial<typeof content>) =>
        onUpdateSection({
          ...section,
          content: { ...content, ...patch },
        });

      const addAboutHighlight = () => {
        const trimmed = newAboutHighlight.trim();
        if (!trimmed || content.highlights.length >= MAX_ABOUT_HIGHLIGHTS) return;
        updateAbout({
          highlights: [
            ...content.highlights,
            trimmed.slice(0, MAX_HIGHLIGHT_LENGTH),
          ],
        });
        setNewAboutHighlight("");
      };

      return (
        <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-900">
              Section Heading <span className="text-coral-500">*</span>
            </label>
            <Input
              value={content.heading}
              maxLength={120}
              onChange={(e) => updateAbout({ heading: e.target.value })}
              placeholder="About the Event"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-900">
              Event Description
            </label>
            <textarea
              rows={5}
              value={content.description}
              maxLength={3000}
              onChange={(e) => updateAbout({ description: e.target.value })}
              placeholder="Share the story, mission, and value of attending this event..."
              className={TEXTAREA_CLASS}
            />
          </div>

          <BuilderImageUpload
            eventId={event.id}
            kind="section-image"
            label="Supporting Image"
            helperText="Editorial side photograph"
            currentPath={content.imagePath}
            mediaUrlMap={mediaUrlMap}
            onUploaded={(path, publicUrl) => {
              if (content.imagePath) onTrackRemovedPath(content.imagePath);
              onMediaUploaded(path, publicUrl);
              updateAbout({ imagePath: path });
            }}
            onRemove={(removedPath) => {
              onTrackRemovedPath(removedPath);
              updateAbout({ imagePath: null });
            }}
            onUploadingChange={onUploadingChange}
          />

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-ink-900">
                About Takeaways ({content.highlights.length}/{MAX_ABOUT_HIGHLIGHTS})
              </label>
            </div>

            <div className="flex gap-2">
              <Input
                value={newAboutHighlight}
                maxLength={MAX_HIGHLIGHT_LENGTH}
                onChange={(e) => setNewAboutHighlight(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addAboutHighlight();
                  }
                }}
                placeholder="Add takeaway bullet..."
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={
                  newAboutHighlight.trim().length === 0 ||
                  content.highlights.length >= MAX_ABOUT_HIGHLIGHTS
                }
                onClick={addAboutHighlight}
                className="shrink-0 h-9"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>

            {content.highlights.length > 0 && (
              <ul className="space-y-1.5">
                {content.highlights.map((item, idx) => (
                  <li
                    key={`about-hl-${idx}`}
                    className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-ivory-soft/50 px-3 py-1.5"
                  >
                    <input
                      type="text"
                      value={item}
                      maxLength={MAX_HIGHLIGHT_LENGTH}
                      onChange={(e) => {
                        const next = [...content.highlights];
                        next[idx] = e.target.value;
                        updateAbout({ highlights: next });
                      }}
                      className="min-w-0 flex-1 bg-transparent text-xs text-ink-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateAbout({
                          highlights: content.highlights.filter(
                            (_, i) => i !== idx
                          ),
                        })
                      }
                      aria-label="Remove takeaway"
                      className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error-text)] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      );
    }

    case "schedule": {
      const content = section.content;
      const updateSchedule = (patch: Partial<typeof content>) =>
        onUpdateSection({
          ...section,
          content: { ...content, ...patch },
        });

      const addItem = () => {
        if (content.items.length >= MAX_SCHEDULE_ITEMS) return;
        const nextItem: ScheduleItem = {
          id: createSectionId(),
          title: "",
          description: "",
          dateLabel: "",
          startTime: "",
          endTime: "",
          location: "",
          speakerRef: "",
        };
        updateSchedule({ items: [...content.items, nextItem] });
      };

      const updateItem = (idx: number, patch: Partial<ScheduleItem>) => {
        const next = content.items.map((item, i) =>
          i === idx ? { ...item, ...patch } : item
        );
        updateSchedule({ items: next });
      };

      return (
        <div className="space-y-4">
          <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-3">
            <label className="block text-xs font-semibold text-ink-900">
              Schedule Intro / Subtitle
            </label>
            <Input
              value={content.subtitle}
              maxLength={300}
              onChange={(e) => updateSchedule({ subtitle: e.target.value })}
              placeholder="Overview of sessions and program flow"
            />
          </Card>

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink-900">
              Agenda Items ({content.items.length}/{MAX_SCHEDULE_ITEMS})
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={content.items.length >= MAX_SCHEDULE_ITEMS}
              onClick={addItem}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Session
            </Button>
          </div>

          {content.items.length === 0 ? (
            <Card className="border-dashed border-[var(--border-default)] bg-ivory-soft/50 p-6 text-center">
              <p className="text-xs text-[var(--text-secondary)]">
                No schedule items yet. Click &ldquo;Add Session&rdquo; to build
                your agenda.
              </p>
            </Card>
          ) : (
            content.items.map((item, idx) => (
              <Card
                key={item.id}
                className="border-[var(--border-subtle)] bg-surface p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                  <span className="text-xs font-semibold text-ink-900">
                    Session #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        updateSchedule({
                          items: moveArrayItem(content.items, idx, "up"),
                        })
                      }
                      aria-label="Move session up"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === content.items.length - 1}
                      onClick={() =>
                        updateSchedule({
                          items: moveArrayItem(content.items, idx, "down"),
                        })
                      }
                      aria-label="Move session down"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSchedule({
                          items: content.items.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Remove session"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-ink-900">
                    Session Title <span className="text-coral-500">*</span>
                  </label>
                  <Input
                    value={item.title}
                    maxLength={120}
                    onChange={(e) => updateItem(idx, { title: e.target.value })}
                    placeholder="e.g. Opening Keynote: Future of Event Tech"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-900">
                      Date Label
                    </label>
                    <Input
                      value={item.dateLabel}
                      maxLength={60}
                      onChange={(e) =>
                        updateItem(idx, { dateLabel: e.target.value })
                      }
                      placeholder="Day 1 · Dec 15"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-900">
                      Start Time
                    </label>
                    <Input
                      value={item.startTime}
                      maxLength={30}
                      onChange={(e) =>
                        updateItem(idx, { startTime: e.target.value })
                      }
                      placeholder="09:30 AM"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-900">
                      End Time
                    </label>
                    <Input
                      value={item.endTime}
                      maxLength={30}
                      onChange={(e) =>
                        updateItem(idx, { endTime: e.target.value })
                      }
                      placeholder="10:30 AM"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-900">
                      Location / Room
                    </label>
                    <Input
                      value={item.location}
                      maxLength={120}
                      onChange={(e) =>
                        updateItem(idx, { location: e.target.value })
                      }
                      placeholder="Main Auditorium"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-900">
                      Speaker(s)
                    </label>
                    <Input
                      value={item.speakerRef}
                      maxLength={120}
                      onChange={(e) =>
                        updateItem(idx, { speakerRef: e.target.value })
                      }
                      placeholder="e.g. Ananya Rao"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-ink-900">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={item.description}
                    maxLength={600}
                    onChange={(e) =>
                      updateItem(idx, { description: e.target.value })
                    }
                    placeholder="Key takeaways or session summary"
                    className={TEXTAREA_CLASS}
                  />
                </div>
              </Card>
            ))
          )}
        </div>
      );
    }

    case "speakers": {
      const content = section.content;
      const updateSpeakers = (patch: Partial<typeof content>) =>
        onUpdateSection({
          ...section,
          content: { ...content, ...patch },
        });

      const addSpeaker = () => {
        if (content.items.length >= MAX_SPEAKER_ITEMS) return;
        const nextSpeaker: SpeakerItem = {
          id: createSectionId(),
          name: "",
          role: "",
          bio: "",
          imagePath: null,
          profileUrl: "",
        };
        updateSpeakers({ items: [...content.items, nextSpeaker] });
      };

      const updateSpeaker = (idx: number, patch: Partial<SpeakerItem>) => {
        updateSpeakers({
          items: content.items.map((item, i) =>
            i === idx ? { ...item, ...patch } : item
          ),
        });
      };

      return (
        <div className="space-y-4">
          <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-3">
            <label className="block text-xs font-semibold text-ink-900">
              Speakers Intro / Subtitle
            </label>
            <Input
              value={content.subtitle}
              maxLength={300}
              onChange={(e) => updateSpeakers({ subtitle: e.target.value })}
              placeholder="Introduce your featured speakers and guests"
            />
          </Card>

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink-900">
              Speaker Profiles ({content.items.length}/{MAX_SPEAKER_ITEMS})
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={content.items.length >= MAX_SPEAKER_ITEMS}
              onClick={addSpeaker}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Speaker
            </Button>
          </div>

          {content.items.length === 0 ? (
            <Card className="border-dashed border-[var(--border-default)] bg-ivory-soft/50 p-6 text-center">
              <p className="text-xs text-[var(--text-secondary)]">
                No speakers added yet. Click &ldquo;Add Speaker&rdquo; to add a
                featured presenter.
              </p>
            </Card>
          ) : (
            content.items.map((speaker, idx) => (
              <Card
                key={speaker.id}
                className="border-[var(--border-subtle)] bg-surface p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                  <span className="text-xs font-semibold text-ink-900">
                    Speaker #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (speaker.imagePath) {
                        onTrackRemovedPath(speaker.imagePath);
                      }
                      updateSpeakers({
                        items: content.items.filter((_, i) => i !== idx),
                      });
                    }}
                    aria-label="Remove speaker"
                    className="inline-flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] px-2 text-[11px] font-medium text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)] cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-900">
                      Full Name <span className="text-coral-500">*</span>
                    </label>
                    <Input
                      value={speaker.name}
                      maxLength={100}
                      onChange={(e) =>
                        updateSpeaker(idx, { name: e.target.value })
                      }
                      placeholder="e.g. Rohan Mehta"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-900">
                      Designation / Role
                    </label>
                    <Input
                      value={speaker.role}
                      maxLength={120}
                      onChange={(e) =>
                        updateSpeaker(idx, { role: e.target.value })
                      }
                      placeholder="VP of Engineering, Addon"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-ink-900">
                    Short Biography
                  </label>
                  <textarea
                    rows={2}
                    value={speaker.bio}
                    maxLength={600}
                    onChange={(e) =>
                      updateSpeaker(idx, { bio: e.target.value })
                    }
                    placeholder="Concise bio highlighting expertise and background"
                    className={TEXTAREA_CLASS}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-ink-900">
                    Social or Profile URL (Optional)
                  </label>
                  <Input
                    type="url"
                    value={speaker.profileUrl}
                    maxLength={500}
                    onChange={(e) =>
                      updateSpeaker(idx, { profileUrl: e.target.value })
                    }
                    placeholder="https://linkedin.com/in/..."
                  />
                </div>

                <BuilderImageUpload
                  eventId={event.id}
                  kind="section-image"
                  label="Profile Photo"
                  helperText="Square portrait"
                  compact
                  currentPath={speaker.imagePath}
                  mediaUrlMap={mediaUrlMap}
                  onUploaded={(path, publicUrl) => {
                    if (speaker.imagePath) onTrackRemovedPath(speaker.imagePath);
                    onMediaUploaded(path, publicUrl);
                    updateSpeaker(idx, { imagePath: path });
                  }}
                  onRemove={(removedPath) => {
                    onTrackRemovedPath(removedPath);
                    updateSpeaker(idx, { imagePath: null });
                  }}
                  onUploadingChange={onUploadingChange}
                />
              </Card>
            ))
          )}
        </div>
      );
    }

    case "sponsors": {
      const content = section.content;
      const updateSponsors = (patch: Partial<typeof content>) =>
        onUpdateSection({
          ...section,
          content: { ...content, ...patch },
        });

      const addSponsor = () => {
        if (content.items.length >= MAX_SPONSOR_ITEMS) return;
        const nextSponsor: SponsorItem = {
          id: createSectionId(),
          name: "",
          tier: "",
          logoPath: null,
          websiteUrl: "",
        };
        updateSponsors({ items: [...content.items, nextSponsor] });
      };

      const updateSponsor = (idx: number, patch: Partial<SponsorItem>) => {
        updateSponsors({
          items: content.items.map((item, i) =>
            i === idx ? { ...item, ...patch } : item
          ),
        });
      };

      return (
        <div className="space-y-4">
          <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-3">
            <label className="block text-xs font-semibold text-ink-900">
              Sponsors Intro / Subtitle
            </label>
            <Input
              value={content.subtitle}
              maxLength={300}
              onChange={(e) => updateSponsors({ subtitle: e.target.value })}
              placeholder="Acknowledge partners and sponsors"
            />
          </Card>

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink-900">
              Sponsors ({content.items.length}/{MAX_SPONSOR_ITEMS})
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={content.items.length >= MAX_SPONSOR_ITEMS}
              onClick={addSponsor}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Sponsor
            </Button>
          </div>

          {content.items.length === 0 ? (
            <Card className="border-dashed border-[var(--border-default)] bg-ivory-soft/50 p-6 text-center">
              <p className="text-xs text-[var(--text-secondary)]">
                No sponsors added yet. Click &ldquo;Add Sponsor&rdquo; to showcase
                partners.
              </p>
            </Card>
          ) : (
            content.items.map((sponsor, idx) => (
              <Card
                key={sponsor.id}
                className="border-[var(--border-subtle)] bg-surface p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                  <span className="text-xs font-semibold text-ink-900">
                    Sponsor #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (sponsor.logoPath) {
                        onTrackRemovedPath(sponsor.logoPath);
                      }
                      updateSponsors({
                        items: content.items.filter((_, i) => i !== idx),
                      });
                    }}
                    aria-label="Remove sponsor"
                    className="inline-flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] px-2 text-[11px] font-medium text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)] cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-900">
                      Sponsor Name <span className="text-coral-500">*</span>
                    </label>
                    <Input
                      value={sponsor.name}
                      maxLength={100}
                      onChange={(e) =>
                        updateSponsor(idx, { name: e.target.value })
                      }
                      placeholder="e.g. Acme Cloud"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-ink-900">
                      Tier / Category
                    </label>
                    <Input
                      value={sponsor.tier}
                      maxLength={60}
                      onChange={(e) =>
                        updateSponsor(idx, { tier: e.target.value })
                      }
                      placeholder="Platinum / Title / Community"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-ink-900">
                    Website URL (Optional)
                  </label>
                  <Input
                    type="url"
                    value={sponsor.websiteUrl}
                    maxLength={500}
                    onChange={(e) =>
                      updateSponsor(idx, { websiteUrl: e.target.value })
                    }
                    placeholder="https://example.com"
                  />
                </div>

                <BuilderImageUpload
                  eventId={event.id}
                  kind="section-image"
                  label="Sponsor Logo"
                  helperText="Transparent PNG or WebP mark"
                  compact
                  currentPath={sponsor.logoPath}
                  mediaUrlMap={mediaUrlMap}
                  onUploaded={(path, publicUrl) => {
                    if (sponsor.logoPath) onTrackRemovedPath(sponsor.logoPath);
                    onMediaUploaded(path, publicUrl);
                    updateSponsor(idx, { logoPath: path });
                  }}
                  onRemove={(removedPath) => {
                    onTrackRemovedPath(removedPath);
                    updateSponsor(idx, { logoPath: null });
                  }}
                  onUploadingChange={onUploadingChange}
                />
              </Card>
            ))
          )}
        </div>
      );
    }

    case "venue": {
      const content = section.content;
      const updateVenue = (patch: Partial<typeof content>) =>
        onUpdateSection({
          ...section,
          content: { ...content, ...patch },
        });

      const fillFromEventVenue = () => {
        updateVenue({
          venueName:
            event.eventMode === "online"
              ? "Online Live Broadcast"
              : event.venueName ?? "",
          address: event.eventMode === "online" ? "" : event.venueAddress ?? "",
        });
      };

      return (
        <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Synced initially from your event record ({event.eventMode}).
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={fillFromEventVenue}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Sync Event Venue
            </Button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-900">
              Venue Name
            </label>
            <Input
              value={content.venueName}
              maxLength={160}
              onChange={(e) => updateVenue({ venueName: e.target.value })}
              placeholder="e.g. Bengaluru International Exhibition Centre"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-900">
              Address / Location Details
            </label>
            <Input
              value={content.address}
              maxLength={300}
              onChange={(e) => updateVenue({ address: e.target.value })}
              placeholder="Street address, city, or online access details"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-900">
              Arrival &amp; Directions Notes
            </label>
            <textarea
              rows={3}
              value={content.description}
              maxLength={1000}
              onChange={(e) => updateVenue({ description: e.target.value })}
              placeholder="Parking, transit stops, gate entry instructions, or virtual check-in guidance"
              className={TEXTAREA_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-900">
              Map Link (Optional)
            </label>
            <Input
              type="url"
              value={content.mapUrl}
              maxLength={500}
              onChange={(e) => updateVenue({ mapUrl: e.target.value })}
              placeholder="https://maps.google.com/..."
            />
          </div>

          <BuilderImageUpload
            eventId={event.id}
            kind="section-image"
            label="Venue Photograph"
            helperText="Exterior or hall view"
            currentPath={content.imagePath}
            mediaUrlMap={mediaUrlMap}
            onUploaded={(path, publicUrl) => {
              if (content.imagePath) onTrackRemovedPath(content.imagePath);
              onMediaUploaded(path, publicUrl);
              updateVenue({ imagePath: path });
            }}
            onRemove={(removedPath) => {
              onTrackRemovedPath(removedPath);
              updateVenue({ imagePath: null });
            }}
            onUploadingChange={onUploadingChange}
          />
        </Card>
      );
    }

    case "faqs": {
      const content = section.content;
      const updateFaqs = (patch: Partial<typeof content>) =>
        onUpdateSection({
          ...section,
          content: { ...content, ...patch },
        });

      const addFaq = () => {
        if (content.items.length >= MAX_FAQ_ITEMS) return;
        const nextFaq: FaqItem = {
          id: createSectionId(),
          question: "",
          answer: "",
        };
        updateFaqs({ items: [...content.items, nextFaq] });
      };

      const updateFaq = (idx: number, patch: Partial<FaqItem>) => {
        updateFaqs({
          items: content.items.map((item, i) =>
            i === idx ? { ...item, ...patch } : item
          ),
        });
      };

      return (
        <div className="space-y-4">
          <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-3">
            <label className="block text-xs font-semibold text-ink-900">
              FAQs Intro / Subtitle
            </label>
            <Input
              value={content.subtitle}
              maxLength={300}
              onChange={(e) => updateFaqs({ subtitle: e.target.value })}
              placeholder="Common questions about registration, format, and attendance"
            />
          </Card>

          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink-900">
              FAQ Items ({content.items.length}/{MAX_FAQ_ITEMS})
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={content.items.length >= MAX_FAQ_ITEMS}
              onClick={addFaq}
            >
              <Plus className="h-3.5 w-3.5" />
              Add FAQ
            </Button>
          </div>

          {content.items.length === 0 ? (
            <Card className="border-dashed border-[var(--border-default)] bg-ivory-soft/50 p-6 text-center">
              <p className="text-xs text-[var(--text-secondary)]">
                No FAQs added yet. Click &ldquo;Add FAQ&rdquo; to create
                expandable answers.
              </p>
            </Card>
          ) : (
            content.items.map((faq, idx) => (
              <Card
                key={faq.id}
                className="border-[var(--border-subtle)] bg-surface p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                  <span className="text-xs font-semibold text-ink-900">
                    FAQ #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        updateFaqs({
                          items: moveArrayItem(content.items, idx, "up"),
                        })
                      }
                      aria-label="Move FAQ up"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === content.items.length - 1}
                      onClick={() =>
                        updateFaqs({
                          items: moveArrayItem(content.items, idx, "down"),
                        })
                      }
                      aria-label="Move FAQ down"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateFaqs({
                          items: content.items.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Remove FAQ"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-ink-900">
                    Question <span className="text-coral-500">*</span>
                  </label>
                  <Input
                    value={faq.question}
                    maxLength={240}
                    onChange={(e) =>
                      updateFaq(idx, { question: e.target.value })
                    }
                    placeholder="e.g. Is parking available at the venue?"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-ink-900">
                    Answer <span className="text-coral-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={faq.answer}
                    maxLength={1200}
                    onChange={(e) =>
                      updateFaq(idx, { answer: e.target.value })
                    }
                    placeholder="Provide a clear, helpful answer..."
                    className={TEXTAREA_CLASS}
                  />
                </div>
              </Card>
            ))
          )}
        </div>
      );
    }

    case "contact": {
      const content = section.content;
      const updateContact = (patch: Partial<typeof content>) =>
        onUpdateSection({
          ...section,
          content: { ...content, ...patch },
        });

      const syncFromEventOrganizer = () => {
        updateContact({
          contactName: event.organizerName,
          email: event.organizerEmail,
          phone: event.organizerPhone ?? "",
        });
      };

      return (
        <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Organizer contact footer details
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={syncFromEventOrganizer}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Sync Organizer Defaults
            </Button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-900">
              Contact Heading <span className="text-coral-500">*</span>
            </label>
            <Input
              value={content.heading}
              maxLength={120}
              onChange={(e) => updateContact({ heading: e.target.value })}
              placeholder="Questions? Get in touch"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-900">
                Contact / Organizer Name
              </label>
              <Input
                value={content.contactName}
                maxLength={120}
                onChange={(e) => updateContact({ contactName: e.target.value })}
                placeholder="Organizer Team"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-900">
                Contact Email
              </label>
              <Input
                type="email"
                value={content.email}
                maxLength={160}
                onChange={(e) => updateContact({ email: e.target.value })}
                placeholder="events@organization.com"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-900">
                Contact Phone (Optional)
              </label>
              <Input
                value={content.phone}
                maxLength={24}
                onChange={(e) => updateContact({ phone: e.target.value })}
                placeholder="+91 98765 43210"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-900">
                Website URL (Optional)
              </label>
              <Input
                type="url"
                value={content.websiteUrl}
                maxLength={500}
                onChange={(e) => updateContact({ websiteUrl: e.target.value })}
                placeholder="https://organization.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-900">
              Social Link (Optional)
            </label>
            <Input
              type="url"
              value={content.socialUrl}
              maxLength={500}
              onChange={(e) => updateContact({ socialUrl: e.target.value })}
              placeholder="https://x.com/..."
            />
          </div>
        </Card>
      );
    }
  }
}
