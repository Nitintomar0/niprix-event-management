"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Eye,
  Loader2,
  Rocket,
  Save,
  Ticket,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type BuilderSaveStatus = "saved" | "unsaved" | "saving" | "error";

interface LandingPageToolbarProps {
  eventId: string;
  eventName: string;
  saveStatus: BuilderSaveStatus;
  hasUnsavedChanges: boolean;
  isUploading: boolean;
  onOpenPreviewModal: () => void;
  onSave: () => void;
}

export function LandingPageToolbar({
  eventId,
  eventName,
  saveStatus,
  hasUnsavedChanges,
  isUploading,
  onOpenPreviewModal,
  onSave,
}: LandingPageToolbarProps) {
  const isSaving = saveStatus === "saving";
  const saveDisabled = !hasUnsavedChanges || isSaving || isUploading;

  return (
    <div className="sticky top-[60px] z-20 border-b border-[var(--border-subtle)] bg-canvas/95 px-4 py-3 backdrop-blur-md sm:px-6">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
        {/* Left: Navigation & Event Title */}
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${eventId}/edit`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back to Event</span>
              <span className="sm:hidden">Back</span>
            </Link>
          </Button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Landing Page Builder
              </span>
              <Badge variant="outline" className="hidden text-[10px] sm:inline-flex">
                NIPRIX Modern Event
              </Badge>
            </div>
            <h1 className="truncate font-display text-sm font-semibold text-ink-900 sm:text-base">
              {eventName}
            </h1>
          </div>
        </div>

        {/* Right: Save State & Primary Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Save State Badge */}
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
              saveStatus === "saved" &&
                "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]",
              saveStatus === "unsaved" &&
                "border-amber-300 bg-amber-50 text-amber-900",
              saveStatus === "saving" &&
                "border-cobalt-200 bg-cobalt-50 text-cobalt-700",
              saveStatus === "error" &&
                "border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error-text)]"
            )}
          >
            {saveStatus === "saved" && <CheckCircle2 className="h-3.5 w-3.5" />}
            {saveStatus === "saving" && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            {saveStatus === "error" && <AlertCircle className="h-3.5 w-3.5" />}
            <span>
              {saveStatus === "saved"
                ? "Saved"
                : saveStatus === "unsaved"
                  ? "Unsaved changes"
                  : saveStatus === "saving"
                    ? "Saving..."
                    : "Save error"}
            </span>
          </div>

          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${eventId}/form-builder`}>
              <ClipboardList className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Form Builder</span>
            </Link>
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${eventId}/tickets`}>
              <Ticket className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Tickets</span>
            </Link>
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${eventId}/publish`}>
              <Rocket className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Publish</span>
            </Link>
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link href={`/dashboard/events/${eventId}/participants`}>
              <Users className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Participants</span>
            </Link>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenPreviewModal}
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Preview</span>
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={saveDisabled}
            onClick={onSave}
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>Save Changes</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
