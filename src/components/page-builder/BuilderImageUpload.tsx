"use client";

import { useId, useRef, useState } from "react";
import {
  ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  formatFileSize,
  getPublicMediaUrl,
  uploadEventMedia,
  validateMediaFile,
  type EventMediaKind,
} from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";

interface BuilderImageUploadProps {
  eventId: string;
  kind: Extract<EventMediaKind, "page-banner" | "section-image">;
  label: string;
  helperText: string;
  currentPath: string | null;
  mediaUrlMap: Record<string, string>;
  onUploaded: (path: string, publicUrl: string) => void;
  onRemove: (removedPath: string) => void;
  aspectClassName?: string;
  compact?: boolean;
  disabled?: boolean;
  onUploadingChange?: (isUploading: boolean) => void;
}

export function BuilderImageUpload({
  eventId,
  kind,
  label,
  helperText,
  currentPath,
  mediaUrlMap,
  onUploaded,
  onRemove,
  aspectClassName = "aspect-[16/7]",
  compact = false,
  disabled = false,
  onUploadingChange,
}: BuilderImageUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFileMeta, setSelectedFileMeta] = useState<{
    name: string;
    size: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const previewUrl = currentPath ? mediaUrlMap[currentPath] ?? null : null;

  const handleCandidate = async (candidate: File | null | undefined) => {
    if (!candidate || isUploading || disabled) return;

    const subject =
      kind === "page-banner" ? "landing page banner" : "section image";
    const validation = validateMediaFile(candidate, subject);
    if (!validation.valid) {
      setError(validation.error ?? "Invalid image file.");
      return;
    }

    setError(null);
    setSelectedFileMeta({ name: candidate.name, size: candidate.size });
    setIsUploading(true);
    onUploadingChange?.(true);

    try {
      const supabase = createClient();
      const uploadRes = await uploadEventMedia(supabase, eventId, kind, candidate);
      if (!uploadRes.path) {
        setError(uploadRes.error ?? "Image upload failed. Please retry.");
        return;
      }

      const publicUrl = getPublicMediaUrl(supabase, uploadRes.path);
      if (!publicUrl) {
        setError("Uploaded image URL could not be resolved.");
        return;
      }

      onUploaded(uploadRes.path, publicUrl);
    } catch {
      setError("Network error during upload. Please retry.");
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
    }
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    void handleCandidate(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (disabled || isUploading) return;
    void handleCandidate(event.dataTransfer.files?.[0]);
  };

  const handleRemove = () => {
    if (!currentPath || isUploading || disabled) return;
    setError(null);
    setSelectedFileMeta(null);
    onRemove(currentPath);
  };

  const interactionDisabled = disabled || isUploading;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
        >
          <ImageIcon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span>{label}</span>
        </label>
        {isUploading && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-cobalt-700">
            <Loader2 className="h-3 w-3 animate-spin" />
            Uploading...
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        disabled={interactionDisabled}
        className="sr-only"
      />

      {!previewUrl ? (
        <div
          role="button"
          tabIndex={interactionDisabled ? -1 : 0}
          aria-label={`Upload ${label}`}
          onClick={() => !interactionDisabled && inputRef.current?.click()}
          onKeyDown={(event) => {
            if (
              !interactionDisabled &&
              (event.key === "Enter" || event.key === " ")
            ) {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            if (!interactionDisabled) setIsDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          className={cn(
            "group flex w-full flex-col items-center justify-center rounded-xl border-[1.5px] border-dashed px-4 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            compact ? "min-h-[88px] py-3" : "min-h-[112px] py-4",
            isDragging
              ? "border-cobalt-600 bg-cobalt-50/75"
              : error
                ? "border-[var(--status-error-text)] bg-[var(--status-error-bg)]/45"
                : "border-[var(--border-default)] bg-ivory-soft/75 hover:border-cobalt-500 hover:bg-ivory-soft",
            interactionDisabled ? "cursor-not-allowed opacity-65" : "cursor-pointer"
          )}
        >
          {isUploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-cobalt-600" />
          ) : (
            <UploadCloud
              className={cn(
                "h-5 w-5 transition-colors",
                isDragging
                  ? "text-cobalt-600"
                  : "text-[var(--text-secondary)] group-hover:text-cobalt-600"
              )}
            />
          )}
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-ink-900">
              {isUploading ? "Uploading image..." : "Click to upload"}
            </span>{" "}
            {!isUploading && "or drag and drop"}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {helperText} · JPEG, PNG, WebP · Max 5 MB
          </p>
        </div>
      ) : (
        <div
          className={cn(
            "overflow-hidden rounded-xl border bg-ivory-soft/70 p-3",
            error
              ? "border-[var(--status-error-text)]"
              : "border-[var(--border-default)]"
          )}
        >
          <div
            className={cn(
              "flex flex-col gap-3",
              compact && "sm:flex-row sm:items-center sm:justify-between"
            )}
          >
            <div
              className={cn(
                "relative overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-surface",
                compact ? "h-16 w-24 shrink-0" : cn("w-full", aspectClassName)
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={`${label} preview`}
                className={cn(
                  "h-full w-full",
                  compact ? "object-contain p-1" : "object-cover"
                )}
              />
              {isUploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-navy-950/45 text-white">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink-900">
                  {selectedFileMeta ? selectedFileMeta.name : `Saved ${label}`}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {selectedFileMeta
                    ? `${formatFileSize(selectedFileMeta.size)} · Ready to save`
                    : "Stored in NIPRIX Storage"}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={interactionDisabled}
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-surface px-2.5 text-xs font-medium text-ink-900 transition-colors hover:bg-surface-muted disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Replace
                </button>
                <button
                  type="button"
                  disabled={interactionDisabled}
                  onClick={handleRemove}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-2.5 text-xs font-medium text-[var(--status-error-text)] transition-colors hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="text-xs font-medium text-[var(--status-error-text)]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
