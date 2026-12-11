"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Images,
  RotateCcw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { formatFileSize, validateMediaFile } from "@/lib/supabase/storage";
import { MAX_EVENT_GALLERY_IMAGES } from "@/lib/events/media-links";
import { cn } from "@/lib/utils";

export type GalleryDraftEntry =
  | {
      kind: "existing";
      id: string;
      path: string;
      url: string;
    }
  | {
      kind: "new";
      id: string;
      file: File;
    };

interface EventGalleryUploadProps {
  items: GalleryDraftEntry[];
  onItemsChange: (items: GalleryDraftEntry[]) => void;
  removedExistingPaths?: string[];
  onRestoreRemoved?: () => void;
  error?: string | null;
  onValidationError?: (message: string | null) => void;
  disabled?: boolean;
}

export function createNewGalleryEntry(file: File): GalleryDraftEntry {
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `new-${crypto.randomUUID()}`
      : `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    kind: "new",
    id,
    file,
  };
}

function LocalFilePreviewThumb({
  file,
  alt,
}: {
  file: File;
  alt: string;
}) {
  const previewUrl = useMemo(() => URL.createObjectURL(file), [file]);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={previewUrl} alt={alt} className="h-full w-full object-cover" />
  );
}

export function EventGalleryUpload({
  items,
  onItemsChange,
  removedExistingPaths = [],
  onRestoreRemoved,
  error,
  onValidationError,
  disabled = false,
}: EventGalleryUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const remainingSlots = Math.max(0, MAX_EVENT_GALLERY_IMAGES - items.length);

  const handleCandidateFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    if (remainingSlots <= 0) {
      onValidationError?.(
        `Gallery limit reached (maximum ${MAX_EVENT_GALLERY_IMAGES} images). Remove an image to add another.`
      );
      return;
    }

    const candidates = Array.from(fileList);
    const validEntries: GalleryDraftEntry[] = [];
    const errors: string[] = [];

    for (const candidate of candidates) {
      if (validEntries.length >= remainingSlots) {
        errors.push(
          `Only ${remainingSlots} additional gallery slot(s) remain (max ${MAX_EVENT_GALLERY_IMAGES}).`
        );
        break;
      }

      const check = validateMediaFile(candidate, "event gallery image");
      if (!check.valid) {
        errors.push(`${candidate.name}: ${check.error ?? "Invalid image."}`);
        continue;
      }

      validEntries.push(createNewGalleryEntry(candidate));
    }

    if (validEntries.length > 0) {
      onItemsChange([...items, ...validEntries]);
    }

    onValidationError?.(errors[0] ?? null);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(targetIndex, 0, moved);
    onItemsChange(next);
  };

  const handleRemove = (index: number) => {
    const next = items.filter((_, i) => i !== index);
    onItemsChange(next);
    onValidationError?.(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
        >
          <Images className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          Event Gallery Images{" "}
          <span className="font-normal text-[var(--text-muted)]">
            (Optional · up to {MAX_EVENT_GALLERY_IMAGES})
          </span>
        </label>
        <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
          {items.length} / {MAX_EVENT_GALLERY_IMAGES} selected
        </span>
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || remainingSlots <= 0}
        onChange={(event) => {
          handleCandidateFiles(event.target.files);
          event.target.value = "";
        }}
        className="sr-only"
      />

      <div
        role="button"
        tabIndex={disabled || remainingSlots <= 0 ? -1 : 0}
        aria-disabled={disabled || remainingSlots <= 0}
        onClick={() => {
          if (!disabled && remainingSlots > 0) {
            inputRef.current?.click();
          }
        }}
        onKeyDown={(event) => {
          if (
            (event.key === "Enter" || event.key === " ") &&
            !disabled &&
            remainingSlots > 0
          ) {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && remainingSlots > 0) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsDragging(false);
          if (!disabled && remainingSlots > 0) {
            handleCandidateFiles(event.dataTransfer.files);
          }
        }}
        className={cn(
          "flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors",
          disabled || remainingSlots <= 0
            ? "cursor-not-allowed border-[var(--border-subtle)] bg-surface-muted/60 opacity-70"
            : isDragging
              ? "cursor-pointer border-cobalt-600 bg-cobalt-50/70"
              : "cursor-pointer border-[var(--border-default)] bg-ivory-soft/50 hover:border-cobalt-600/50 hover:bg-ivory-soft"
        )}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-cobalt-700 shadow-xs border border-[var(--border-subtle)]">
          <UploadCloud className="h-4 w-4" />
        </span>
        <p className="mt-2 text-xs font-semibold text-ink-900">
          {remainingSlots > 0
            ? "Add event gallery photos"
            : `Maximum ${MAX_EVENT_GALLERY_IMAGES} gallery images added`}
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
          Drag and drop or click to upload · JPEG, PNG, WebP · Max 5 MB each
        </p>
      </div>

      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item, index) => (
            <div
              key={item.id}
              className="group overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-surface"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                {item.kind === "existing" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt={`Gallery image ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <LocalFilePreviewThumb
                    file={item.file}
                    alt={`Pending gallery image ${index + 1}`}
                  />
                )}
                <span className="absolute left-2 top-2 rounded-md bg-ink-900/75 px-1.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                  #{index + 1}
                </span>
                {item.kind === "new" && (
                  <span className="absolute right-2 top-2 rounded-md bg-cobalt-600/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    New
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-1 border-t border-[var(--border-subtle)] px-2 py-1.5">
                <span className="truncate text-[10.5px] text-[var(--text-muted)]">
                  {item.kind === "new"
                    ? formatFileSize(item.file.size)
                    : "Saved"}
                </span>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={disabled || index === 0}
                    onClick={() => handleMove(index, -1)}
                    aria-label={`Move gallery image ${index + 1} earlier`}
                    className="rounded p-1 text-[var(--text-secondary)] hover:bg-surface-muted hover:text-ink-900 disabled:opacity-35"
                  >
                    <ArrowLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled || index === items.length - 1}
                    onClick={() => handleMove(index, 1)}
                    aria-label={`Move gallery image ${index + 1} later`}
                    className="rounded p-1 text-[var(--text-secondary)] hover:bg-surface-muted hover:text-ink-900 disabled:opacity-35"
                  >
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemove(index)}
                    aria-label={`Remove gallery image ${index + 1}`}
                    className="rounded p-1 text-[var(--status-error-text)] hover:bg-coral-50 disabled:opacity-35"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {removedExistingPaths.length > 0 && onRestoreRemoved && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11.5px] text-amber-900">
          <span>
            {removedExistingPaths.length} saved gallery image(s) queued for
            removal when you save.
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={onRestoreRemoved}
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:text-amber-950"
          >
            <RotateCcw className="h-3 w-3" />
            Restore
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-[var(--status-error-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
