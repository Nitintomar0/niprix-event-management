"use client";

import { useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import {
  MAX_HIGHLIGHT_LENGTH,
  MAX_PAGE_DESCRIPTION_LENGTH,
  MAX_PAGE_HEADING_LENGTH,
  MAX_PAGE_HIGHLIGHTS,
} from "@/lib/page-builder/validation";
import type { BuilderPageState } from "@/types/page-builder";
import { BuilderImageUpload } from "@/components/page-builder/BuilderImageUpload";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface PageContentEditorProps {
  eventId: string;
  page: BuilderPageState;
  mediaUrlMap: Record<string, string>;
  onUpdatePage: (
    patch: Partial<
      Pick<BuilderPageState, "heading" | "description" | "highlights">
    >
  ) => void;
  onUpdateTheme: (patch: Partial<BuilderPageState["theme"]>) => void;
  onMediaUploaded: (path: string, publicUrl: string) => void;
  onTrackRemovedPath: (path: string) => void;
  onUploadingChange: (isUploading: boolean) => void;
}

export function PageContentEditor({
  eventId,
  page,
  mediaUrlMap,
  onUpdatePage,
  onUpdateTheme,
  onMediaUploaded,
  onTrackRemovedPath,
  onUploadingChange,
}: PageContentEditorProps) {
  const [newHighlight, setNewHighlight] = useState("");

  const handleAddHighlight = () => {
    const trimmed = newHighlight.trim();
    if (!trimmed || page.highlights.length >= MAX_PAGE_HIGHLIGHTS) return;
    onUpdatePage({
      highlights: [...page.highlights, trimmed.slice(0, MAX_HIGHLIGHT_LENGTH)],
    });
    setNewHighlight("");
  };

  const handleRemoveHighlight = (index: number) => {
    onUpdatePage({
      highlights: page.highlights.filter((_, idx) => idx !== index),
    });
  };

  return (
    <div className="space-y-5">
      {/* Page Heading & Hero Copy */}
      <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
        <div className="border-b border-[var(--border-subtle)] pb-3">
          <h3 className="font-display text-sm font-semibold text-ink-900">
            Page Heading &amp; Hero Copy
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Customize the top hero banner copy and page title shown to attendees.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="pb-page-heading"
              className="text-xs font-semibold text-ink-900"
            >
              Page Heading <span className="text-coral-500">*</span>
            </label>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {page.heading.length}/{MAX_PAGE_HEADING_LENGTH}
            </span>
          </div>
          <Input
            id="pb-page-heading"
            value={page.heading}
            maxLength={MAX_PAGE_HEADING_LENGTH}
            onChange={(e) => onUpdatePage({ heading: e.target.value })}
            placeholder="Main event page title"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="pb-page-description"
              className="text-xs font-semibold text-ink-900"
            >
              Supporting Subtitle / Description
            </label>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {page.description.length}/{MAX_PAGE_DESCRIPTION_LENGTH}
            </span>
          </div>
          <textarea
            id="pb-page-description"
            rows={3}
            value={page.description}
            maxLength={MAX_PAGE_DESCRIPTION_LENGTH}
            onChange={(e) => onUpdatePage({ description: e.target.value })}
            placeholder="Brief subtitle introducing what attendees will experience"
            className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-ink-900 shadow-[var(--shadow-xs)] transition-colors placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="pb-hero-heading"
                className="text-xs font-semibold text-ink-900"
              >
                Hero Headline
              </label>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {page.theme.heroHeading.length}/{MAX_PAGE_HEADING_LENGTH}
              </span>
            </div>
            <Input
              id="pb-hero-heading"
              value={page.theme.heroHeading}
              maxLength={MAX_PAGE_HEADING_LENGTH}
              onChange={(e) =>
                onUpdateTheme({ heroHeading: e.target.value })
              }
              placeholder="Defaults to Page Heading if left blank"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="pb-hero-description"
                className="text-xs font-semibold text-ink-900"
              >
                Hero Supporting Copy
              </label>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {page.theme.heroDescription.length}/{MAX_PAGE_DESCRIPTION_LENGTH}
              </span>
            </div>
            <textarea
              id="pb-hero-description"
              rows={3}
              value={page.theme.heroDescription}
              maxLength={MAX_PAGE_DESCRIPTION_LENGTH}
              onChange={(e) =>
                onUpdateTheme({ heroDescription: e.target.value })
              }
              placeholder="Defaults to Supporting Subtitle if left blank"
              className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-ink-900 shadow-[var(--shadow-xs)] transition-colors placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>
      </Card>

      {/* Landing Page Banner */}
      <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-3">
        <div className="border-b border-[var(--border-subtle)] pb-3">
          <h3 className="font-display text-sm font-semibold text-ink-900">
            Landing Page Banner
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Upload a hero cover banner scoped to this event folder.
          </p>
        </div>

        <BuilderImageUpload
          eventId={eventId}
          kind="page-banner"
          label="Hero Banner Image"
          helperText="Recommended 16:9 widescreen image"
          currentPath={page.theme.bannerPath}
          mediaUrlMap={mediaUrlMap}
          onUploaded={(path, publicUrl) => {
            if (page.theme.bannerPath) {
              onTrackRemovedPath(page.theme.bannerPath);
            }
            onMediaUploaded(path, publicUrl);
            onUpdateTheme({ bannerPath: path });
          }}
          onRemove={(removedPath) => {
            onTrackRemovedPath(removedPath);
            onUpdateTheme({ bannerPath: null });
          }}
          onUploadingChange={onUploadingChange}
        />
      </Card>

      {/* Editable Key Highlights */}
      <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cobalt-600" />
            <div>
              <h3 className="font-display text-sm font-semibold text-ink-900">
                Key Event Highlights
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Add up to {MAX_PAGE_HIGHLIGHTS} concise highlight pills below the
                hero.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
            {page.highlights.length}/{MAX_PAGE_HIGHLIGHTS}
          </span>
        </div>

        <div className="flex gap-2">
          <Input
            value={newHighlight}
            maxLength={MAX_HIGHLIGHT_LENGTH}
            onChange={(e) => setNewHighlight(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddHighlight();
              }
            }}
            placeholder="e.g. Executive networking dinner included"
            aria-label="New event highlight"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={
              newHighlight.trim().length === 0 ||
              page.highlights.length >= MAX_PAGE_HIGHLIGHTS
            }
            onClick={handleAddHighlight}
            className="shrink-0 h-9"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
        </div>

        {page.highlights.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-default)] bg-ivory-soft/50 px-4 py-4 text-center text-xs text-[var(--text-muted)]">
            No key highlights added yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {page.highlights.map((item, idx) => (
              <li
                key={`hl-edit-${idx}`}
                className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-ivory-soft/50 px-3 py-2"
              >
                <input
                  type="text"
                  value={item}
                  maxLength={MAX_HIGHLIGHT_LENGTH}
                  onChange={(e) => {
                    const next = [...page.highlights];
                    next[idx] = e.target.value;
                    onUpdatePage({ highlights: next });
                  }}
                  aria-label={`Highlight ${idx + 1}`}
                  className="min-w-0 flex-1 bg-transparent text-xs font-medium text-ink-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveHighlight(idx)}
                  aria-label={`Remove highlight ${idx + 1}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error-text)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
