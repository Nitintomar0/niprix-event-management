"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ImageIcon, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { formatFileSize, validateMediaFile } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";

interface EventMediaUploadProps {
  kind: "banner" | "logo";
  label: string;
  helperText: string;
  file: File | null;
  onFileChange: (file: File | null) => void;
  existingUrl?: string | null;
  removedExisting?: boolean;
  onRemoveExisting?: () => void;
  onRestoreExisting?: () => void;
  error?: string | null;
  onValidationError?: (message: string | null) => void;
  disabled?: boolean;
}

export function EventMediaUpload({
  kind,
  label,
  helperText,
  file,
  onFileChange,
  existingUrl,
  removedExisting = false,
  onRemoveExisting,
  onRestoreExisting,
  error,
  onValidationError,
  disabled = false,
}: EventMediaUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const localPreviewUrl = useMemo(() => {
    if (!file) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const activePreviewUrl =
    localPreviewUrl ?? (!removedExisting ? existingUrl ?? null : null);

  const handleCandidate = (candidate: File | null | undefined) => {
    if (!candidate) return;
    const validation = validateMediaFile(
      candidate,
      kind === "banner" ? "event banner" : "event logo"
    );
    if (!validation.valid) {
      onValidationError?.(validation.error ?? "Invalid image file.");
      return;
    }

    onValidationError?.(null);
    onFileChange(candidate);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    handleCandidate(event.target.files?.[0]);
    event.target.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    handleCandidate(event.dataTransfer.files?.[0]);
  };

  const handleClear = () => {
    onValidationError?.(null);
    if (file) {
      onFileChange(null);
    } else if (existingUrl && !removedExisting) {
      onRemoveExisting?.();
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="flex items-center gap-1.5 text-xs font-semibold text-ink-900"
        >
          <ImageIcon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span>{label}</span>
          <span className="font-normal text-[var(--text-muted)]">(Optional)</span>
        </label>

        {removedExisting && existingUrl && !file && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onRestoreExisting?.()}
            className="text-xs font-medium text-cobalt-700 hover:underline cursor-pointer"
          >
            Restore saved image
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        disabled={disabled}
        className="sr-only"
      />

      {!activePreviewUrl ? (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label={`Upload ${label}`}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(event) => {
            if (!disabled && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          className={cn(
            "group flex min-h-[116px] w-full flex-col items-center justify-center rounded-xl border-[1.5px] border-dashed px-4 py-5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isDragging
              ? "border-cobalt-600 bg-cobalt-50/75"
              : error
                ? "border-[var(--status-error-text)] bg-[var(--status-error-bg)]/45"
                : "border-[var(--border-default)] bg-ivory-soft/75 hover:border-cobalt-500 hover:bg-ivory-soft",
            disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
          )}
        >
          <UploadCloud
            className={cn(
              "h-6 w-6 transition-colors",
              isDragging
                ? "text-cobalt-600"
                : "text-[var(--text-secondary)] group-hover:text-cobalt-600"
            )}
          />
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-ink-900">Click to upload</span>{" "}
            or drag and drop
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
              "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
              kind === "banner" && "sm:flex-col sm:items-stretch"
            )}
          >
            <div
              className={cn(
                "overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-surface",
                kind === "banner"
                  ? "aspect-[16/7] w-full"
                  : "h-20 w-20 shrink-0 p-1"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePreviewUrl}
                alt={`${label} preview`}
                className={cn(
                  "h-full w-full",
                  kind === "banner" ? "object-cover" : "object-contain"
                )}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink-900">
                  {file ? file.name : `Saved ${label}`}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {file
                    ? `${formatFileSize(file.size)} · Selected for upload`
                    : "Stored in NIPRIX Storage"}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-surface px-2.5 text-xs font-medium text-ink-900 transition-colors hover:bg-surface-muted disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Replace
                </button>
                {(file || onRemoveExisting) && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={handleClear}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-2.5 text-xs font-medium text-[var(--status-error-text)] transition-colors hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
