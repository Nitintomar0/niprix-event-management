"use client";

import { useState } from "react";
import {
  AlignLeft,
  CalendarDays,
  CheckSquare,
  ChevronDownSquare,
  CircleDot,
  FileUp,
  Hash,
  Mail,
  Phone,
  Plus,
  Sparkles,
  Type,
} from "lucide-react";
import {
  FIELD_LIBRARY_CATEGORIES,
  FIELD_TYPE_CATALOG,
  PRESET_FIELD_TEMPLATES,
  type PresetFieldTemplate,
} from "@/lib/registration-form/defaults";
import { MAX_FORM_FIELDS } from "@/lib/registration-form/validation";
import type { RegistrationFieldType } from "@/types/registration-form";
import { cn } from "@/lib/utils";

interface FieldLibraryProps {
  currentFieldCount: number;
  existingFieldKeys: string[];
  onAddFieldType: (type: RegistrationFieldType) => void;
  onAddPreset: (preset: PresetFieldTemplate) => void;
}

const FIELD_ICONS: Record<
  RegistrationFieldType,
  React.ComponentType<{ className?: string }>
> = {
  short_text: Type,
  long_text: AlignLeft,
  email: Mail,
  phone: Phone,
  number: Hash,
  dropdown: ChevronDownSquare,
  radio: CircleDot,
  checkbox: CheckSquare,
  date: CalendarDays,
  file: FileUp,
};

export function FieldLibrary({
  currentFieldCount,
  existingFieldKeys,
  onAddFieldType,
  onAddPreset,
}: FieldLibraryProps) {
  const [tab, setTab] = useState<"types" | "presets">("types");
  const atLimit = currentFieldCount >= MAX_FORM_FIELDS;
  const existingKeySet = new Set(existingFieldKeys.map((k) => k.toLowerCase()));

  return (
    <div className="flex h-full flex-col rounded-2xl border border-[var(--border-subtle)] bg-surface shadow-[var(--shadow-xs)]">
      {/* Header + Library Tab Switch */}
      <div className="border-b border-[var(--border-subtle)] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-ink-900">Field Library</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              {currentFieldCount}/{MAX_FORM_FIELDS} fields configured
            </p>
          </div>
          {atLimit && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
              Max reached
            </span>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Field library mode"
          className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-default)] bg-surface-muted/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "types"}
            onClick={() => setTab("types")}
            className={cn(
              "rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              tab === "types"
                ? "bg-navy-900 text-white shadow-xs"
                : "text-[var(--text-secondary)] hover:text-ink-900"
            )}
          >
            Field Types (9)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "presets"}
            onClick={() => setTab("presets")}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              tab === "presets"
                ? "bg-navy-900 text-white shadow-xs"
                : "text-[var(--text-secondary)] hover:text-ink-900"
            )}
          >
            <Sparkles className="h-3 w-3" />
            Presets (11)
          </button>
        </div>
      </div>

      {/* Scrollable Library Content */}
      <div data-lenis-prevent className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {tab === "types" ? (
          FIELD_LIBRARY_CATEGORIES.map((category) => {
            const entries = FIELD_TYPE_CATALOG.filter(
              (item) => item.category === category.key
            );
            return (
              <div key={category.key} className="space-y-2">
                <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {category.label}
                </p>
                <div className="space-y-1.5">
                  {entries.map((entry) => {
                    const Icon = FIELD_ICONS[entry.type];
                    return (
                      <button
                        key={entry.type}
                        type="button"
                        disabled={atLimit}
                        onClick={() => onAddFieldType(entry.type)}
                        className="group flex w-full items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-surface p-2.5 text-left transition-colors hover:border-cobalt-600 hover:bg-cobalt-50/50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-surface-muted text-ink-900 transition-colors group-hover:border-cobalt-200 group-hover:bg-white group-hover:text-cobalt-700">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-ink-900">
                              {entry.label}
                            </span>
                            <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] group-hover:text-cobalt-700" />
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                            {entry.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        ) : (
          <div className="space-y-2">
            <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              Common Organizer Presets
            </p>
            <div className="space-y-1.5">
              {PRESET_FIELD_TEMPLATES.map((preset) => {
                const Icon = FIELD_ICONS[preset.fieldType];
                const alreadyExists = existingKeySet.has(preset.key);
                return (
                  <button
                    key={preset.key}
                    type="button"
                    disabled={atLimit}
                    onClick={() => onAddPreset(preset)}
                    className="group flex w-full items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-surface p-2.5 text-left transition-colors hover:border-cobalt-600 hover:bg-cobalt-50/50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-surface-muted text-ink-900 group-hover:border-cobalt-200 group-hover:bg-white group-hover:text-cobalt-700">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink-900">
                          {preset.label}
                        </p>
                        <p className="truncate text-[10px] text-[var(--text-muted)]">
                          {preset.fieldType.replace("_", " ")} ·{" "}
                          {preset.isRequired ? "Required" : "Optional"}
                          {alreadyExists ? " · Already added" : ""}
                        </p>
                      </div>
                    </div>
                    <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] group-hover:text-cobalt-700" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
