"use client";

import { Monitor, Smartphone } from "lucide-react";
import { DynamicRegistrationForm } from "@/components/registration-form/DynamicRegistrationForm";
import type { RegistrationFormDefinition } from "@/types/registration-form";
import { cn } from "@/lib/utils";

interface RegistrationFormPreviewProps {
  form: RegistrationFormDefinition;
  viewportMode: "desktop" | "mobile";
  onViewportModeChange: (mode: "desktop" | "mobile") => void;
}

export function RegistrationFormPreview({
  form,
  viewportMode,
  onViewportModeChange,
}: RegistrationFormPreviewProps) {
  const enabledFields = form.fields.filter((f) => f.isEnabled);
  const requiredCount = enabledFields.filter((f) => f.isRequired).length;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-[var(--border-subtle)] bg-surface shadow-[var(--shadow-xs)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-2.5">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink-900">
            Live Form Preview
          </p>
          <p className="truncate text-[11px] text-[var(--text-muted)] tabular-nums">
            {enabledFields.length} active{" "}
            {enabledFields.length === 1 ? "field" : "fields"} · {requiredCount}{" "}
            required
          </p>
        </div>

        <div
          role="group"
          aria-label="Preview viewport width"
          className="inline-flex shrink-0 rounded-lg border border-[var(--border-default)] bg-surface-muted/60 p-0.5"
        >
          <button
            type="button"
            onClick={() => onViewportModeChange("desktop")}
            aria-label="Desktop preview"
            aria-pressed={viewportMode === "desktop"}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
              viewportMode === "desktop"
                ? "bg-navy-900 text-white"
                : "text-[var(--text-secondary)] hover:text-ink-900"
            )}
          >
            <Monitor className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => onViewportModeChange("mobile")}
            aria-label="Mobile preview"
            aria-pressed={viewportMode === "mobile"}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
              viewportMode === "mobile"
                ? "bg-navy-900 text-white"
                : "text-[var(--text-secondary)] hover:text-ink-900"
            )}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mobile</span>
          </button>
        </div>
      </div>

      <div
        data-lenis-prevent
        className="flex-1 overflow-y-auto bg-ivory-soft/75 p-3 sm:p-4"
      >
        <div
          className={cn(
            "mx-auto transition-all duration-200",
            viewportMode === "mobile" ? "max-w-[390px]" : "w-full"
          )}
        >
          <DynamicRegistrationForm
            form={form}
            mode="preview"
            viewportMode={viewportMode}
          />
        </div>
      </div>
    </div>
  );
}
