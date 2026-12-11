"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateEventSlugAction } from "@/app/dashboard/events/[eventId]/publish/actions";
import {
  buildPublicEventPath,
  buildPublicEventUrl,
  normalizeEventSlug,
  validateEventSlug,
} from "@/lib/publishing/slug";
import type { EventLifecycleStatus } from "@/types/tickets";

interface PublicUrlCardProps {
  eventId: string;
  currentSlug: string;
  eventStatus: EventLifecycleStatus;
  initialSiteOrigin: string | null;
  onSlugSaved: (nextSlug: string) => void;
}

const emptySubscribe = () => () => {};

export function PublicUrlCard({
  eventId,
  currentSlug,
  eventStatus,
  initialSiteOrigin,
  onSlugSaved,
}: PublicUrlCardProps) {
  const [slugInput, setSlugInput] = useState(currentSlug);
  const clientOrigin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => null
  );
  const browserOrigin = initialSiteOrigin ?? clientOrigin;
  const [isSavingSlug, setIsSavingSlug] = useState(false);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [slugSavedNotice, setSlugSavedNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const savedPath = buildPublicEventPath(currentSlug);
  const savedDisplayUrl = buildPublicEventUrl(currentSlug, browserOrigin);
  const normalizedPreview = normalizeEventSlug(slugInput);
  const previewPath = buildPublicEventPath(
    normalizedPreview || currentSlug
  );
  const isModified = slugInput.trim().toLowerCase() !== currentSlug;
  const isCancelled = eventStatus === "cancelled";

  const handleNormalizeClick = () => {
    const normalized = normalizeEventSlug(slugInput);
    setSlugInput(normalized);
    setSlugError(null);
    setSlugSavedNotice(null);
  };

  const handleSaveSlug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingSlug || isCancelled) return;
    setSlugError(null);
    setSlugSavedNotice(null);

    const validation = validateEventSlug(slugInput);
    if (!validation.ok) {
      setSlugError(validation.error);
      return;
    }

    setIsSavingSlug(true);
    try {
      const res = await updateEventSlugAction({
        eventId,
        slug: validation.slug,
      });
      if (!res.ok) {
        setSlugError(res.error);
        setIsSavingSlug(false);
        return;
      }
      setSlugInput(res.slug);
      setSlugSavedNotice("Public event URL updated.");
      onSlugSaved(res.slug);
      setIsSavingSlug(false);
    } catch {
      setSlugError("Unable to update event slug due to a network or server error.");
      setIsSavingSlug(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(savedDisplayUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Card className="border-[var(--border-subtle)] bg-surface p-5 sm:p-6 space-y-5">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cobalt-50 text-cobalt-700 border border-cobalt-100">
              <Globe className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">
                Public Event URL &amp; Slug
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Unique public address where visitors view your event landing page
                and register.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopyUrl()}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--status-success-text)]" />
                Copied Link
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy URL
              </>
            )}
          </Button>

          {eventStatus === "published" ? (
            <Button variant="primary" size="sm" asChild>
              <a href={savedPath} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5" />
                Open Public Page
              </a>
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled
              title="Publish this event to activate the public URL"
            >
              <Lock className="h-3.5 w-3.5" />
              Public Link Locked ({eventStatus})
            </Button>
          )}
        </div>
      </div>

      {/* Active URL Preview Banner */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/80 p-3.5 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            <Link2 className="h-3.5 w-3.5 text-cobalt-700" />
            {eventStatus === "published"
              ? "Live Public Event URL"
              : "Reserved Draft URL (Returns 404 Until Published)"}
          </span>
          <span className="text-[11px] font-medium text-[var(--text-muted)]">
            {eventStatus === "published" ? "Publicly reachable" : "Private draft"}
          </span>
        </div>
        <p className="break-all font-mono text-xs font-medium text-ink-900 sm:text-sm">
          {savedDisplayUrl}
        </p>
      </div>

      {/* Slug Editor Form */}
      <form onSubmit={(e) => void handleSaveSlug(e)} className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="publish-slug-input"
            className="text-xs font-semibold text-ink-900"
          >
            Custom Event Slug
          </label>
          <button
            type="button"
            disabled={isCancelled || isSavingSlug}
            onClick={handleNormalizeClick}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-cobalt-700 hover:text-cobalt-800 disabled:opacity-40 cursor-pointer"
          >
            <Sparkles className="h-3 w-3" />
            Format lowercase slug
          </button>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-surface focus-within:border-cobalt-600 focus-within:ring-2 focus-within:ring-cobalt-600/20">
            <span className="shrink-0 border-r border-[var(--border-subtle)] bg-ivory-soft px-3 py-2 font-mono text-xs text-[var(--text-muted)]">
              /event/
            </span>
            <Input
              id="publish-slug-input"
              value={slugInput}
              disabled={isCancelled || isSavingSlug}
              onChange={(e) => {
                setSlugInput(e.target.value);
                setSlugError(null);
                setSlugSavedNotice(null);
              }}
              placeholder="annual-summit-2027"
              className="border-0 font-mono text-xs sm:text-sm focus-visible:ring-0"
            />
          </div>

          <Button
            type="submit"
            variant="outline"
            size="md"
            disabled={isCancelled || isSavingSlug || !isModified}
            className="shrink-0"
          >
            {isSavingSlug ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Updating...
              </>
            ) : (
              "Save Slug"
            )}
          </Button>
        </div>

        <p className="text-[11px] text-[var(--text-muted)]">
          Preview path: <code className="font-mono text-ink-900">{previewPath}</code> ·
          Use 3–80 lowercase letters, numbers, and hyphens. Changing a
          published slug updates the live public link immediately.
        </p>

        {slugError && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3 py-2 text-xs text-[var(--status-error-text)]"
          >
            {slugError}
          </p>
        )}

        {slugSavedNotice && !slugError && (
          <p
            role="status"
            className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-xs font-medium text-[var(--status-success-text)]"
          >
            {slugSavedNotice}
          </p>
        )}
      </form>
    </Card>
  );
}
