"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ImageIcon, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import {
  formatFileSize,
  validateOrganizationLogoFile,
} from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";

interface OrganizationLogoUploadProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
  error?: string | null;
  onValidationError?: (message: string | null) => void;
  disabled?: boolean;
  label?: string;
  required?: boolean;
}

export function OrganizationLogoUpload({
  file,
  onFileChange,
  error,
  onValidationError,
  disabled = false,
  label = "Organization Logo",
  required = true,
}: OrganizationLogoUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const previewUrl = useMemo(() => {
    if (!file) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleCandidateFile = (candidate: File | null | undefined) => {
    if (!candidate) return;
    const validation = validateOrganizationLogoFile(candidate);
    if (!validation.valid) {
      onValidationError?.(validation.error ?? "Invalid logo image.");
      return;
    }

    onValidationError?.(null);
    onFileChange(candidate);
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    handleCandidateFile(selected);
    event.target.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (disabled) return;
    handleCandidateFile(event.dataTransfer.files?.[0]);
  };

  const handleRemove = () => {
    onValidationError?.(null);
    onFileChange(null);
  };

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#172338]"
      >
        <ImageIcon className="h-3.5 w-3.5 text-[#5D687D]" />
        <span>
          {label}
          {required && <span className="ml-0.5 text-[#C77B59]">*</span>}
        </span>
      </label>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        disabled={disabled}
        className="sr-only"
      />

      {!file ? (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label="Upload organization logo"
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
            "group relative flex min-h-[116px] w-full items-center justify-center overflow-hidden rounded-[12px] border-[1.5px] border-dashed px-4 py-5 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E3C96]/35",
            isDragging
              ? "border-[#2E3C96] bg-[#EEF1FA]/80"
              : error
                ? "border-[#D95D4B] bg-[#FEF3F2]/50"
                : "border-[#CECAC2] bg-[#FAF9F7] hover:border-[#313C8E]/75 hover:bg-[#F5F2EB]",
            disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
          )}
        >
          {/* Subtle diagonal translucent picture watermark matching reference */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-8 top-1/2 hidden -translate-y-1/2 rotate-[10deg] opacity-[0.09] sm:block"
          >
            <div className="flex h-[74px] w-[96px] items-center justify-center rounded-2xl bg-[#5A628E]">
              <ImageIcon className="h-9 w-9 text-white" />
            </div>
          </div>

          <div className="relative z-10 flex flex-col items-center gap-1">
            <UploadCloud
              className={cn(
                "h-6 w-6 transition-colors",
                isDragging
                  ? "text-[#465BC5]"
                  : "text-[#3B4861] group-hover:text-[#465BC5]"
              )}
              strokeWidth={1.7}
            />
            <p className="text-[12.5px] text-[#3B465E]">
              <span className="font-semibold text-[#172338]">
                Click to upload
              </span>{" "}
              or drag and drop
            </p>
            <p className="text-[11px] text-[#788296]">
              JPEG, PNG or WebP · Max 5 MB
            </p>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-col gap-3 rounded-xl border bg-[#FAF8F4]/80 p-3.5 sm:flex-row sm:items-center sm:justify-between",
            error ? "border-[#D95D4B]" : "border-[#DDD7CC]"
          )}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E5E0D7] bg-white p-1 shadow-[var(--shadow-xs)]">
              {previewUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Selected organization logo preview"
                  className="h-full w-full object-contain"
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#172338]">
                {file.name}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6A7487]">
                {formatFileSize(file.size)} · Ready to upload
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D4CEC3] bg-white px-2.5 text-xs font-medium text-[#172338] transition-colors hover:bg-[#F5F2EB] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Replace
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={handleRemove}
              aria-label="Remove selected logo"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#F3CBC6] bg-[#FEF3F2] px-2.5 text-xs font-medium text-[#B42318] transition-colors hover:bg-[#FEE4E2] disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              Remove
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-[#B42318]">
          {error}
        </p>
      )}
    </div>
  );
}
