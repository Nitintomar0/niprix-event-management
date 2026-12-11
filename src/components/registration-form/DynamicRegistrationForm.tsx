"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
} from "lucide-react";
import { getReadableForeground } from "@/lib/page-builder/validation";
import {
  isChoiceFieldType,
  validateDynamicFormSubmission,
} from "@/lib/registration-form/validation";
import type {
  DynamicAnswerValue,
  RegistrationFieldConfig,
  RegistrationFormDefinition,
} from "@/types/registration-form";
import { cn } from "@/lib/utils";

interface DynamicRegistrationFormProps {
  form: RegistrationFormDefinition;
  mode?: "preview" | "interactive";
  submitLabel?: string;
  viewportMode?: "desktop" | "mobile";
  themeColors?: {
    primaryColor: string;
    accentColor: string;
    backgroundColor: string;
    textColor: string;
  };
  headingFontCss?: string;
  onSubmitAnswers?: (
    answers: Record<string, DynamicAnswerValue>
  ) => Promise<void> | void;
  isSubmitting?: boolean;
  submitDisabledReason?: string | null;
  externalFieldErrors?: Record<string, string>;
  onClearExternalFieldError?: (fieldKey: string) => void;
  beforeSubmitSlot?: React.ReactNode;
  className?: string;
}

function buildInitialValues(
  fields: RegistrationFieldConfig[]
): Record<string, DynamicAnswerValue> {
  const initial: Record<string, DynamicAnswerValue> = {};
  for (const field of fields) {
    if (!field.isEnabled) continue;
    if (field.fieldType === "checkbox") {
      const def = field.validationRules.defaultValue.trim();
      initial[field.fieldKey] =
        def && field.options.includes(def) ? [def] : [];
    } else {
      initial[field.fieldKey] = field.validationRules.defaultValue ?? "";
    }
  }
  return initial;
}

function buildConfigSignature(fields: RegistrationFieldConfig[]): string {
  return fields
    .map(
      (f) =>
        `${f.fieldKey}:${f.fieldType}:${f.isEnabled}:${f.options.join("|")}:${f.validationRules.defaultValue}`
    )
    .join(";");
}

export function DynamicRegistrationForm({
  form,
  mode = "preview",
  submitLabel = "Complete Registration",
  viewportMode = "desktop",
  themeColors,
  headingFontCss,
  onSubmitAnswers,
  isSubmitting = false,
  submitDisabledReason = null,
  externalFieldErrors,
  onClearExternalFieldError,
  beforeSubmitSlot,
  className,
}: DynamicRegistrationFormProps) {
  const activeFields = useMemo(
    () =>
      [...form.fields]
        .filter((field) => field.isEnabled)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [form.fields]
  );

  const configSignature = useMemo(
    () => buildConfigSignature(activeFields),
    [activeFields]
  );

  const [values, setValues] = useState<Record<string, DynamicAnswerValue>>(() =>
    buildInitialValues(activeFields)
  );
  const [trackedSignature, setTrackedSignature] = useState(configSignature);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [previewSuccessMessage, setPreviewSuccessMessage] = useState<
    string | null
  >(null);

  if (configSignature !== trackedSignature) {
    setTrackedSignature(configSignature);
    setValues(buildInitialValues(activeFields));
    setFieldErrors({});
    setPreviewSuccessMessage(null);
  }

  const accentColor = themeColors?.accentColor ?? "#465BC5";
  const primaryColor = themeColors?.primaryColor ?? "#172338";
  const accentFg = getReadableForeground(accentColor);
  const isDarkCanvas =
    themeColors &&
    getReadableForeground(themeColors.backgroundColor) === "#FAF8F4";

  const handleStringChange = (fieldKey: string, nextVal: string) => {
    setPreviewSuccessMessage(null);
    onClearExternalFieldError?.(fieldKey);
    setFieldErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const copy = { ...prev };
      delete copy[fieldKey];
      return copy;
    });
    setValues((prev) => ({ ...prev, [fieldKey]: nextVal }));
  };

  const handleCheckboxToggle = (fieldKey: string, option: string) => {
    setPreviewSuccessMessage(null);
    onClearExternalFieldError?.(fieldKey);
    setFieldErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const copy = { ...prev };
      delete copy[fieldKey];
      return copy;
    });
    setValues((prev) => {
      const current = Array.isArray(prev[fieldKey])
        ? (prev[fieldKey] as string[])
        : [];
      const exists = current.includes(option);
      return {
        ...prev,
        [fieldKey]: exists
          ? current.filter((item) => item !== option)
          : [...current, option],
      };
    });
  };

  const handleResetSample = () => {
    setValues(buildInitialValues(activeFields));
    setFieldErrors({});
    setPreviewSuccessMessage(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPreviewSuccessMessage(null);

    const validation = validateDynamicFormSubmission(activeFields, values);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});

    if (mode === "preview") {
      setPreviewSuccessMessage(
        "Sample validation passed — no registration was submitted in preview mode."
      );
      return;
    }

    if (submitDisabledReason) {
      return;
    }

    await onSubmitAnswers?.(values);
  };

  const inputBaseClass = cn(
    "w-full rounded-lg border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2",
    isDarkCanvas
      ? "border-white/20 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/40"
      : "border-[var(--border-default)] bg-white text-ink-900 placeholder:text-[var(--text-muted)] focus-visible:ring-cobalt-600/35"
  );

  return (
    <div
      className={cn(
        "rounded-2xl border p-5 shadow-[var(--shadow-xs)]",
        viewportMode === "mobile" ? "p-4" : "sm:p-6",
        isDarkCanvas
          ? "border-white/15 bg-white/8 text-white"
          : "border-[var(--border-subtle)] bg-white text-ink-900",
        className
      )}
    >
      {/* Form Header */}
      <div className="border-b border-current/10 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3
              className="text-lg font-semibold tracking-tight sm:text-xl"
              style={headingFontCss ? { fontFamily: headingFontCss } : undefined}
            >
              {form.title || "Event Registration"}
            </h3>
            {form.description.trim() && (
              <p className="mt-1 text-xs leading-relaxed opacity-75 sm:text-sm">
                {form.description}
              </p>
            )}
          </div>

          {!form.isActive && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
              Form Inactive
            </span>
          )}
        </div>
      </div>

      {/* Empty Fields State */}
      {activeFields.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-current/20 px-4 py-8 text-center">
          <ClipboardCheck className="mx-auto h-6 w-6 opacity-50" />
          <p className="mt-2 text-sm font-medium opacity-85">
            No registration fields configured yet
          </p>
          <p className="mt-1 text-xs opacity-65">
            Add fields from the Field Library to build your registration form.
          </p>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
          {activeFields.map((field) => {
            const errorMsg =
              fieldErrors[field.fieldKey] ?? externalFieldErrors?.[field.fieldKey];
            const strVal =
              typeof values[field.fieldKey] === "string"
                ? (values[field.fieldKey] as string)
                : "";
            const arrVal = Array.isArray(values[field.fieldKey])
              ? (values[field.fieldKey] as string[])
              : [];
            const choiceMissingOptions =
              isChoiceFieldType(field.fieldType) && field.options.length === 0;

            return (
              <div key={field.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`dyn-field-${field.id}`}
                    className="text-xs font-semibold sm:text-[13px]"
                  >
                    {field.label}
                    {field.isRequired && (
                      <span
                        aria-hidden="true"
                        className="ml-1 text-coral-500"
                      >
                        *
                      </span>
                    )}
                  </label>
                  {field.isRequired && (
                    <span className="text-[10px] font-medium uppercase tracking-wider opacity-60">
                      Required
                    </span>
                  )}
                </div>

                {choiceMissingOptions ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-300/80 bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>
                      Configuration required: add at least one valid option for{" "}
                      <strong>{field.label}</strong> before attendees can select
                      a choice.
                    </span>
                  </div>
                ) : field.fieldType === "long_text" ? (
                  <textarea
                    id={`dyn-field-${field.id}`}
                    rows={3}
                    value={strVal}
                    onChange={(e) =>
                      handleStringChange(field.fieldKey, e.target.value)
                    }
                    placeholder={field.validationRules.placeholder}
                    aria-invalid={Boolean(errorMsg)}
                    className={inputBaseClass}
                  />
                ) : field.fieldType === "dropdown" ? (
                  <select
                    id={`dyn-field-${field.id}`}
                    value={strVal}
                    onChange={(e) =>
                      handleStringChange(field.fieldKey, e.target.value)
                    }
                    aria-invalid={Boolean(errorMsg)}
                    className={inputBaseClass}
                  >
                    <option value="">
                      {field.validationRules.placeholder || "Select an option"}
                    </option>
                    {field.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : field.fieldType === "radio" ? (
                  <div
                    id={`dyn-field-${field.id}`}
                    role="radiogroup"
                    aria-label={field.label}
                    className="grid gap-2"
                  >
                    {field.options.map((opt) => {
                      const checked = strVal === opt;
                      return (
                        <label
                          key={opt}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer sm:text-sm",
                            checked
                              ? isDarkCanvas
                                ? "border-white/50 bg-white/15"
                                : "border-cobalt-600 bg-cobalt-50/75"
                              : isDarkCanvas
                                ? "border-white/15 bg-white/5"
                                : "border-[var(--border-subtle)] bg-ivory-soft/50"
                          )}
                        >
                          <input
                            type="radio"
                            name={`radio-${field.id}`}
                            value={opt}
                            checked={checked}
                            onChange={() =>
                              handleStringChange(field.fieldKey, opt)
                            }
                            className="h-3.5 w-3.5 accent-cobalt-600"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : field.fieldType === "checkbox" ? (
                  <div
                    id={`dyn-field-${field.id}`}
                    role="group"
                    aria-label={field.label}
                    className="grid gap-2"
                  >
                    {field.options.map((opt) => {
                      const checked = arrVal.includes(opt);
                      return (
                        <label
                          key={opt}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer sm:text-sm",
                            checked
                              ? isDarkCanvas
                                ? "border-white/50 bg-white/15"
                                : "border-cobalt-600 bg-cobalt-50/75"
                              : isDarkCanvas
                                ? "border-white/15 bg-white/5"
                                : "border-[var(--border-subtle)] bg-ivory-soft/50"
                          )}
                        >
                          <input
                            type="checkbox"
                            value={opt}
                            checked={checked}
                            onChange={() =>
                              handleCheckboxToggle(field.fieldKey, opt)
                            }
                            className="h-3.5 w-3.5 rounded accent-cobalt-600"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <input
                    id={`dyn-field-${field.id}`}
                    type={
                      field.fieldType === "email"
                        ? "email"
                        : field.fieldType === "phone"
                          ? "tel"
                          : field.fieldType === "number"
                            ? "number"
                            : field.fieldType === "date"
                              ? "date"
                              : "text"
                    }
                    value={strVal}
                    onChange={(e) =>
                      handleStringChange(field.fieldKey, e.target.value)
                    }
                    placeholder={field.validationRules.placeholder}
                    min={
                      field.fieldType === "number" &&
                      typeof field.validationRules.min === "number"
                        ? field.validationRules.min
                        : undefined
                    }
                    max={
                      field.fieldType === "number" &&
                      typeof field.validationRules.max === "number"
                        ? field.validationRules.max
                        : undefined
                    }
                    aria-invalid={Boolean(errorMsg)}
                    className={inputBaseClass}
                  />
                )}

                {field.validationRules.helperText.trim() && (
                  <p className="text-[11px] leading-relaxed opacity-70">
                    {field.validationRules.helperText}
                  </p>
                )}

                {errorMsg && (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#B42318]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{errorMsg}</span>
                  </p>
                )}
              </div>
            );
          })}

          {previewSuccessMessage && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2.5 text-xs font-medium text-[var(--status-success-text)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{previewSuccessMessage}</span>
            </div>
          )}

          {beforeSubmitSlot}

          {submitDisabledReason && mode === "interactive" && (
            <div
              role="note"
              className="flex items-start gap-2 rounded-lg border border-current/15 bg-current/[0.04] px-3.5 py-2.5 text-xs leading-relaxed opacity-85"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{submitDisabledReason}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <button
              type="submit"
              disabled={isSubmitting || Boolean(submitDisabledReason)}
              aria-disabled={isSubmitting || Boolean(submitDisabledReason)}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-lg px-4 text-xs font-semibold shadow-xs transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer sm:flex-none sm:min-w-[190px]"
              style={{
                backgroundColor: themeColors ? accentColor : primaryColor,
                color: themeColors ? accentFg : "#FFFFFF",
              }}
            >
              {isSubmitting
                ? "Submitting..."
                : mode === "preview"
                  ? `Test ${submitLabel}`
                  : submitLabel}
            </button>

            {mode === "preview" && (
              <button
                type="button"
                onClick={handleResetSample}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-current/15 px-3 text-xs font-medium opacity-80 transition-opacity hover:opacity-100 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Sample
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
