"use client";

import {
  AlertTriangle,
  CheckCircle2,
  LayoutTemplate,
  Palette,
  RotateCcw,
  Type,
} from "lucide-react";
import {
  BUILDER_COLOR_PRESETS,
  BUILDER_FONT_OPTIONS,
} from "@/lib/page-builder/defaults";
import {
  DEFAULT_THEME_COLORS,
  getContrastRatio,
  isValidHexColor,
  normalizeBuilderTemplateKey,
} from "@/lib/page-builder/validation";
import {
  PAGE_BUILDER_TEMPLATES,
  type BuilderFontKey,
  type BuilderTemplateKey,
  type BuilderThemeConfig,
} from "@/types/page-builder";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface LandingPageAppearanceEditorProps {
  templateKey: string;
  onSelectTemplate: (templateKey: BuilderTemplateKey) => void;
  theme: BuilderThemeConfig;
  onChange: (patch: Partial<BuilderThemeConfig>) => void;
}

const COLOR_FIELDS: Array<{
  key: "primaryColor" | "accentColor" | "backgroundColor" | "textColor";
  label: string;
  hint: string;
}> = [
  {
    key: "primaryColor",
    label: "Primary Color",
    hint: "Hero banner backdrop & contact footer",
  },
  {
    key: "accentColor",
    label: "Accent Color",
    hint: "Primary CTA buttons, section bars & badges",
  },
  {
    key: "backgroundColor",
    label: "Page Background",
    hint: "Main landing page canvas color",
  },
  {
    key: "textColor",
    label: "Body Text Color",
    hint: "Headings and section copy foreground",
  },
];

export function LandingPageAppearanceEditor({
  templateKey,
  onSelectTemplate,
  theme,
  onChange,
}: LandingPageAppearanceEditorProps) {
  const activeTemplateKey = normalizeBuilderTemplateKey(templateKey);
  const bgTextContrast = getContrastRatio(
    theme.backgroundColor,
    theme.textColor
  );
  const lowContrast = bgTextContrast < 4.5;

  const handleResetDefaults = () => {
    onChange({
      ...DEFAULT_THEME_COLORS,
      fontFamily: "manrope",
    });
  };

  return (
    <div className="space-y-5">
      {/* Landing Page Template Selector */}
      <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
          <LayoutTemplate className="h-4 w-4 text-cobalt-600" />
          <div>
            <h3 className="font-display text-sm font-semibold text-ink-900">
              Page Layout Template
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Switch visual layouts freely without losing any saved sections,
              media, or registration configuration.
            </p>
          </div>
        </div>

        <div className="grid gap-3">
          {PAGE_BUILDER_TEMPLATES.map((tpl) => {
            const active = activeTemplateKey === tpl.key;
            return (
              <button
                key={tpl.key}
                type="button"
                onClick={() => onSelectTemplate(tpl.key)}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                  active
                    ? "border-cobalt-600 bg-cobalt-50/75 ring-1 ring-cobalt-600/20"
                    : "border-[var(--border-subtle)] bg-surface hover:border-[var(--border-default)]"
                )}
              >
                {/* Compact Template Layout Wireframe */}
                <div
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 flex h-12 w-16 shrink-0 flex-col overflow-hidden rounded-lg border border-black/10 p-1.5",
                    tpl.key === "niprix-modern"
                      ? "bg-[#172338] text-white"
                      : tpl.key === "creative-festival"
                        ? "bg-gradient-to-br from-[#3730A3] via-[#4F46E5] to-[#F43F5E] text-white"
                        : "bg-[#FAF8F4] text-[#10192A]"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="h-1.5 w-6 rounded-full bg-current opacity-85" />
                    <span className="h-1.5 w-2.5 rounded-full bg-current opacity-40" />
                  </div>
                  <div className="mt-1.5 h-2.5 w-full rounded bg-current opacity-20" />
                  <div className="mt-auto grid grid-cols-2 gap-1">
                    <span className="h-2 rounded-xs bg-current opacity-25" />
                    <span className="h-2 rounded-xs bg-current opacity-15" />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-900">
                      {tpl.name}
                    </span>
                    {active && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-cobalt-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <CheckCircle2 className="h-3 w-3" />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] font-medium text-cobalt-700">
                    {tpl.tagline}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[var(--text-muted)]">
                    {tpl.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Presets */}
      <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-cobalt-600" />
            <div>
              <h3 className="font-display text-sm font-semibold text-ink-900">
                Color Palettes
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Apply a curated NIPRIX theme or customize hex colors below.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResetDefaults}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {BUILDER_COLOR_PRESETS.map((preset) => {
            const active =
              theme.primaryColor.toUpperCase() === preset.primaryColor &&
              theme.accentColor.toUpperCase() === preset.accentColor &&
              theme.backgroundColor.toUpperCase() === preset.backgroundColor;

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    primaryColor: preset.primaryColor,
                    accentColor: preset.accentColor,
                    backgroundColor: preset.backgroundColor,
                    textColor: preset.textColor,
                  })
                }
                className={cn(
                  "flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-colors cursor-pointer",
                  active
                    ? "border-cobalt-600 bg-cobalt-50/70"
                    : "border-[var(--border-subtle)] bg-surface hover:border-[var(--border-default)]"
                )}
              >
                <div className="flex items-center gap-1.5">
                  {[
                    preset.primaryColor,
                    preset.accentColor,
                    preset.backgroundColor,
                    preset.textColor,
                  ].map((hex, idx) => (
                    <span
                      key={`${preset.id}-${idx}`}
                      className="h-4 w-4 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <span className="text-xs font-semibold text-ink-900">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Individual Hex Pickers */}
        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          {COLOR_FIELDS.map((field) => {
            const currentVal = theme[field.key];
            const pickerVal = isValidHexColor(currentVal)
              ? currentVal
              : DEFAULT_THEME_COLORS[field.key];

            return (
              <div
                key={field.key}
                className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/60 p-3"
              >
                <label
                  htmlFor={`color-${field.key}`}
                  className="block text-xs font-semibold text-ink-900"
                >
                  {field.label}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={`${field.label} picker`}
                    value={pickerVal}
                    onChange={(e) =>
                      onChange({ [field.key]: e.target.value.toUpperCase() })
                    }
                    className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-[var(--border-default)] bg-surface p-0.5"
                  />
                  <Input
                    id={`color-${field.key}`}
                    value={currentVal}
                    onChange={(e) =>
                      onChange({ [field.key]: e.target.value })
                    }
                    placeholder="#172338"
                    maxLength={7}
                    className="font-mono text-xs uppercase"
                  />
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {field.hint}
                </p>
                {!isValidHexColor(currentVal) && (
                  <p className="text-[11px] font-medium text-[var(--status-error-text)]">
                    Enter a valid 6-digit hex color (e.g. #172338).
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {lowContrast && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50 p-3 text-xs text-amber-950"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="leading-relaxed">
              Low text contrast detected between Page Background and Body Text (
              {bgTextContrast.toFixed(1)}:1). Aim for at least 4.5:1 so attendee
              copy remains easy to read.
            </p>
          </div>
        )}
      </Card>

      {/* Typography Selector */}
      <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
          <Type className="h-4 w-4 text-cobalt-600" />
          <div>
            <h3 className="font-display text-sm font-semibold text-ink-900">
              Display Typography
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Choose a curated typeface loaded safely by NIPRIX.
            </p>
          </div>
        </div>

        <div className="grid gap-3">
          {BUILDER_FONT_OPTIONS.map((font) => {
            const active = theme.fontFamily === font.key;
            return (
              <button
                key={font.key}
                type="button"
                onClick={() =>
                  onChange({ fontFamily: font.key as BuilderFontKey })
                }
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                  active
                    ? "border-cobalt-600 bg-cobalt-50/70"
                    : "border-[var(--border-subtle)] bg-surface hover:border-[var(--border-default)]"
                )}
              >
                <div className="space-y-0.5">
                  <p
                    className="text-base font-semibold text-ink-900"
                    style={{ fontFamily: font.cssFamily }}
                  >
                    {font.label}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {font.description}
                  </p>
                </div>

                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    active
                      ? "bg-cobalt-600 text-white"
                      : "bg-surface-muted text-[var(--text-muted)]"
                  )}
                >
                  {active ? "Active" : "Select"}
                </span>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
