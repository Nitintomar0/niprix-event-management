"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Trash2,
} from "lucide-react";
import { FIELD_TYPE_CATALOG } from "@/lib/registration-form/defaults";
import {
  FIELD_KEY_REGEX,
  MAX_DEFAULT_VALUE_LENGTH,
  MAX_FIELD_KEY_LENGTH,
  MAX_FIELD_LABEL_LENGTH,
  MAX_FORM_DESCRIPTION_LENGTH,
  MAX_FORM_FIELDS,
  MAX_FORM_TITLE_LENGTH,
  MAX_HELPER_TEXT_LENGTH,
  MAX_PLACEHOLDER_LENGTH,
  isChoiceFieldType,
} from "@/lib/registration-form/validation";
import {
  ALLOWED_PARTICIPANT_FILE_MIMES,
  REGISTRATION_FIELD_TYPES,
  type AllowedParticipantFileMime,
  type RegistrationFieldConfig,
  type RegistrationFieldType,
  type RegistrationFormDefinition,
} from "@/types/registration-form";
import { FieldOptionsEditor } from "@/components/registration-form/FieldOptionsEditor";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface FieldEditorProps {
  form: RegistrationFormDefinition;
  selectedFieldId: string | null;
  onSelectField: (fieldId: string | null) => void;
  onUpdateFormMeta: (
    patch: Partial<
      Pick<RegistrationFormDefinition, "title" | "description" | "isActive">
    >
  ) => void;
  onUpdateField: (updated: RegistrationFieldConfig) => void;
  onDuplicateField: (fieldId: string) => void;
  onDeleteField: (fieldId: string) => void;
  onMoveField: (fieldId: string, direction: "up" | "down") => void;
}

const FIELD_TYPE_LABELS: Record<RegistrationFieldType, string> =
  Object.fromEntries(
    FIELD_TYPE_CATALOG.map((item) => [item.type, item.label])
  ) as Record<RegistrationFieldType, string>;

export function FieldEditor({
  form,
  selectedFieldId,
  onSelectField,
  onUpdateFormMeta,
  onUpdateField,
  onDuplicateField,
  onDeleteField,
  onMoveField,
}: FieldEditorProps) {
  const [pendingDeleteField, setPendingDeleteField] =
    useState<RegistrationFieldConfig | null>(null);

  const canDuplicate = form.fields.length < MAX_FORM_FIELDS;

  const parseOptionalNumber = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  };

  return (
    <>
      <div className="space-y-4">
        {/* Form Metadata & Status */}
        <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink-900">
                Registration Form Settings
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Heading and guidance shown above the registration fields.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onUpdateFormMeta({ isActive: !form.isActive })}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                form.isActive
                  ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
                  : "border-[var(--border-default)] bg-surface-muted text-[var(--text-secondary)]"
              )}
            >
              {form.isActive ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  Form Active
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Form Inactive
                </>
              )}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="rf-title"
                className="text-xs font-semibold text-ink-900"
              >
                Form Title <span className="text-coral-500">*</span>
              </label>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {form.title.length}/{MAX_FORM_TITLE_LENGTH}
              </span>
            </div>
            <Input
              id="rf-title"
              value={form.title}
              maxLength={MAX_FORM_TITLE_LENGTH}
              onChange={(e) => onUpdateFormMeta({ title: e.target.value })}
              placeholder="e.g. Attendee Registration"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="rf-description"
                className="text-xs font-semibold text-ink-900"
              >
                Introductory Description
              </label>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {form.description.length}/{MAX_FORM_DESCRIPTION_LENGTH}
              </span>
            </div>
            <textarea
              id="rf-description"
              rows={2}
              value={form.description}
              maxLength={MAX_FORM_DESCRIPTION_LENGTH}
              onChange={(e) =>
                onUpdateFormMeta({ description: e.target.value })
              }
              placeholder="Provide brief instructions for attendees registering for this event..."
              className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-ink-900 shadow-[var(--shadow-xs)] transition-colors placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </Card>

        {/* Ordered Fields Header */}
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="text-xs font-semibold text-ink-900">
            Form Fields ({form.fields.length})
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            Click any field card to configure settings
          </span>
        </div>

        {/* Empty Form State */}
        {form.fields.length === 0 ? (
          <Card className="border-dashed border-[var(--border-default)] bg-surface p-8 text-center">
            <p className="text-sm font-semibold text-ink-900">
              No fields in this registration form
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Add fields or presets from the Field Library to start collecting
              attendee responses.
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {form.fields.map((field, index) => {
              const isSelected = selectedFieldId === field.id;
              const isChoice = isChoiceFieldType(field.fieldType);
              const missingChoiceOptions =
                isChoice && field.options.length === 0;
              const hasAnswers = (field.answerCount ?? 0) > 0;
              const keyValid = FIELD_KEY_REGEX.test(field.fieldKey);

              return (
                <Card
                  key={field.id}
                  className={cn(
                    "overflow-hidden transition-colors",
                    isSelected
                      ? "border-cobalt-600 bg-surface shadow-[var(--shadow-sm)]"
                      : "border-[var(--border-subtle)] bg-surface hover:border-[var(--border-default)]"
                  )}
                >
                  {/* Card Header Bar */}
                  <div
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-2 px-4 py-3",
                      isSelected && "border-b border-[var(--border-subtle)] bg-cobalt-50/45"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectField(isSelected ? null : field.id)
                      }
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-muted text-[11px] font-semibold text-ink-900 tabular-nums">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-ink-900 sm:text-sm">
                            {field.label || "Untitled Field"}
                          </span>
                          {field.isRequired && (
                            <span className="text-xs font-bold text-coral-500">
                              *
                            </span>
                          )}
                          {!field.isEnabled && (
                            <Badge variant="muted" className="text-[10px]">
                              Disabled / Archived
                            </Badge>
                          )}
                          {missingChoiceOptions && (
                            <Badge
                              variant="outline"
                              className="border-amber-300 bg-amber-50 text-[10px] text-amber-900"
                            >
                              Needs options
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                          {FIELD_TYPE_LABELS[field.fieldType]} ·{" "}
                          <code className="font-mono">{field.fieldKey}</code>
                          {hasAnswers
                            ? ` · ${field.answerCount} answer(s)`
                            : ""}
                        </p>
                      </div>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform",
                          isSelected && "rotate-180"
                        )}
                      />
                    </button>

                    {/* Quick Field Actions */}
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMoveField(field.id, "up")}
                        aria-label={`Move ${field.label} up`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-ink-900 hover:bg-surface-muted disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={index === form.fields.length - 1}
                        onClick={() => onMoveField(field.id, "down")}
                        aria-label={`Move ${field.label} down`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-ink-900 hover:bg-surface-muted disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={!canDuplicate}
                        onClick={() => onDuplicateField(field.id)}
                        aria-label={`Duplicate ${field.label}`}
                        title="Duplicate field"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-ink-900 hover:bg-surface-muted disabled:opacity-35 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteField(field)}
                        aria-label={
                          hasAnswers
                            ? `Archive ${field.label}`
                            : `Delete ${field.label}`
                        }
                        title={
                          hasAnswers
                            ? "Archive field (has historical answers)"
                            : "Delete field"
                        }
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-surface text-[var(--text-muted)] hover:border-[var(--status-error-border)] hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error-text)] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Field Configuration */}
                  {isSelected && (
                    <div className="space-y-4 p-4 sm:p-5">
                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`field-label-${field.id}`}
                            className="text-xs font-semibold text-ink-900"
                          >
                            Field Label <span className="text-coral-500">*</span>
                          </label>
                          <Input
                            id={`field-label-${field.id}`}
                            value={field.label}
                            maxLength={MAX_FIELD_LABEL_LENGTH}
                            onChange={(e) =>
                              onUpdateField({
                                ...field,
                                label: e.target.value,
                              })
                            }
                            placeholder="e.g. College / University"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor={`field-type-${field.id}`}
                            className="text-xs font-semibold text-ink-900"
                          >
                            Field Type
                          </label>
                          <select
                            id={`field-type-${field.id}`}
                            value={field.fieldType}
                            disabled={hasAnswers}
                            onChange={(e) => {
                              const nextType = e.target
                                .value as RegistrationFieldType;
                              const nextOptions = isChoiceFieldType(nextType)
                                ? field.options.length > 0
                                  ? field.options
                                  : ["Option 1", "Option 2"]
                                : [];
                              onUpdateField({
                                ...field,
                                fieldType: nextType,
                                options: nextOptions,
                              });
                            }}
                            className="h-10 w-full rounded-lg border border-input bg-surface px-3 text-sm text-ink-900 shadow-[var(--shadow-xs)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {REGISTRATION_FIELD_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {FIELD_TYPE_LABELS[t]}
                              </option>
                            ))}
                          </select>
                          {hasAnswers && (
                            <p className="text-[10.5px] text-[var(--text-muted)]">
                              Type locked because answers already exist.
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`field-key-${field.id}`}
                            className="text-xs font-semibold text-ink-900"
                          >
                            Machine Field Key
                          </label>
                          <Input
                            id={`field-key-${field.id}`}
                            value={field.fieldKey}
                            maxLength={MAX_FIELD_KEY_LENGTH}
                            disabled={hasAnswers}
                            onChange={(e) =>
                              onUpdateField({
                                ...field,
                                fieldKey: e.target.value
                                  .toLowerCase()
                                  .replace(/[^a-z0-9_]/g, "_"),
                              })
                            }
                            className="font-mono text-xs"
                          />
                          {!keyValid ? (
                            <p className="text-[11px] font-medium text-[var(--status-error-text)]">
                              Must start with a lowercase letter (a–z, 0–9, _).
                            </p>
                          ) : (
                            <p className="text-[10.5px] text-[var(--text-muted)]">
                              Stable key preserved across label edits &amp;
                              reorders.
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col justify-end gap-2 pb-1">
                          <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-ivory-soft/60 px-3 py-2 text-xs font-semibold text-ink-900 cursor-pointer">
                            <span>Required Field</span>
                            <input
                              type="checkbox"
                              checked={field.isRequired}
                              onChange={(e) =>
                                onUpdateField({
                                  ...field,
                                  isRequired: e.target.checked,
                                })
                              }
                              className="h-4 w-4 rounded accent-cobalt-600"
                            />
                          </label>

                          <label className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-ivory-soft/60 px-3 py-2 text-xs font-semibold text-ink-900 cursor-pointer">
                            <span>Enabled on Registration Form</span>
                            <input
                              type="checkbox"
                              checked={field.isEnabled}
                              onChange={(e) =>
                                onUpdateField({
                                  ...field,
                                  isEnabled: e.target.checked,
                                })
                              }
                              className="h-4 w-4 rounded accent-cobalt-600"
                            />
                          </label>
                        </div>
                      </div>

                      {/* Placeholder & Helper Text */}
                      <div className="grid gap-3.5 sm:grid-cols-2">
                        {field.fieldType !== "radio" &&
                          field.fieldType !== "checkbox" &&
                          field.fieldType !== "date" &&
                          field.fieldType !== "file" && (
                            <div className="space-y-1.5">
                              <label
                                htmlFor={`field-placeholder-${field.id}`}
                                className="text-xs font-semibold text-ink-900"
                              >
                                Placeholder
                              </label>
                              <Input
                                id={`field-placeholder-${field.id}`}
                                value={field.validationRules.placeholder}
                                maxLength={MAX_PLACEHOLDER_LENGTH}
                                onChange={(e) =>
                                  onUpdateField({
                                    ...field,
                                    validationRules: {
                                      ...field.validationRules,
                                      placeholder: e.target.value,
                                    },
                                  })
                                }
                                placeholder="Input hint text"
                              />
                            </div>
                          )}

                        <div
                          className={cn(
                            "space-y-1.5",
                            (field.fieldType === "radio" ||
                              field.fieldType === "checkbox" ||
                              field.fieldType === "date" ||
                              field.fieldType === "file") &&
                              "sm:col-span-2"
                          )}
                        >
                          <label
                            htmlFor={`field-helper-${field.id}`}
                            className="text-xs font-semibold text-ink-900"
                          >
                            Helper Text / Instructions
                          </label>
                          <Input
                            id={`field-helper-${field.id}`}
                            value={field.validationRules.helperText}
                            maxLength={MAX_HELPER_TEXT_LENGTH}
                            onChange={(e) =>
                              onUpdateField({
                                ...field,
                                validationRules: {
                                  ...field.validationRules,
                                  helperText: e.target.value,
                                },
                              })
                            }
                            placeholder="Displayed beneath the input field"
                          />
                        </div>
                      </div>

                      {/* Default Value & Type-Specific Rules */}
                      <div className="grid gap-3.5 sm:grid-cols-3">
                        {field.fieldType !== "file" && (
                          <div className="space-y-1.5 sm:col-span-1">
                            <label
                              htmlFor={`field-default-${field.id}`}
                              className="text-xs font-semibold text-ink-900"
                            >
                              Default Value
                            </label>
                            <Input
                              id={`field-default-${field.id}`}
                              type={
                                field.fieldType === "date" ? "date" : "text"
                              }
                              value={field.validationRules.defaultValue}
                              maxLength={MAX_DEFAULT_VALUE_LENGTH}
                              onChange={(e) =>
                                onUpdateField({
                                  ...field,
                                  validationRules: {
                                    ...field.validationRules,
                                    defaultValue: e.target.value,
                                  },
                                })
                              }
                              placeholder="Optional"
                            />
                          </div>
                        )}

                        {field.fieldType === "file" && (
                          <div className="space-y-3 sm:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/70 p-3.5">
                            <div className="grid gap-3 sm:grid-cols-12">
                              <div className="space-y-1.5 sm:col-span-8">
                                <span className="block text-xs font-semibold text-ink-900">
                                  Allowed File Formats
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {ALLOWED_PARTICIPANT_FILE_MIMES.map((mime) => {
                                    const currentAllowed =
                                      field.validationRules.allowedFileTypes &&
                                      field.validationRules.allowedFileTypes
                                        .length > 0
                                        ? field.validationRules.allowedFileTypes
                                        : [...ALLOWED_PARTICIPANT_FILE_MIMES];
                                    const active =
                                      currentAllowed.includes(mime);
                                    const shortLabel =
                                      mime === "application/pdf"
                                        ? "PDF"
                                        : mime.split("/")[1]?.toUpperCase() ??
                                          mime;

                                    return (
                                      <button
                                        key={mime}
                                        type="button"
                                        onClick={() => {
                                          const next = active
                                            ? currentAllowed.filter(
                                                (m) => m !== mime
                                              )
                                            : [...currentAllowed, mime];
                                          if (next.length === 0) return;
                                          onUpdateField({
                                            ...field,
                                            validationRules: {
                                              ...field.validationRules,
                                              allowedFileTypes:
                                                next as AllowedParticipantFileMime[],
                                            },
                                          });
                                        }}
                                        className={cn(
                                          "rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                                          active
                                            ? "border-cobalt-600 bg-cobalt-50 text-cobalt-800"
                                            : "border-[var(--border-subtle)] bg-surface text-[var(--text-muted)]"
                                        )}
                                      >
                                        {shortLabel}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              <div className="space-y-1.5 sm:col-span-4">
                                <label
                                  htmlFor={`field-max-mb-${field.id}`}
                                  className="block text-xs font-semibold text-ink-900"
                                >
                                  Max File Size (MB)
                                </label>
                                <select
                                  id={`field-max-mb-${field.id}`}
                                  value={
                                    field.validationRules.maxFileSizeMb ?? 5
                                  }
                                  onChange={(e) =>
                                    onUpdateField({
                                      ...field,
                                      validationRules: {
                                        ...field.validationRules,
                                        maxFileSizeMb: Number(e.target.value),
                                      },
                                    })
                                  }
                                  className="h-9 w-full rounded-lg border border-input bg-surface px-2.5 text-xs font-medium text-ink-900"
                                >
                                  {[1, 2, 3, 4, 5].map((mb) => (
                                    <option key={mb} value={mb}>
                                      {mb} MB max
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Uploaded files are stored privately inside{" "}
                              <code className="text-[10.5px]">
                                niprix-participant-uploads
                              </code>{" "}
                              and accessed strictly by your organization via
                              short-lived signed download links.
                            </p>
                          </div>
                        )}

                        {(field.fieldType === "short_text" ||
                          field.fieldType === "long_text") && (
                          <>
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-ink-900">
                                Min Length
                              </label>
                              <Input
                                type="number"
                                min={0}
                                max={5000}
                                value={field.validationRules.minLength ?? ""}
                                onChange={(e) =>
                                  onUpdateField({
                                    ...field,
                                    validationRules: {
                                      ...field.validationRules,
                                      minLength: parseOptionalNumber(
                                        e.target.value
                                      ),
                                    },
                                  })
                                }
                                placeholder="None"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-ink-900">
                                Max Length
                              </label>
                              <Input
                                type="number"
                                min={1}
                                max={5000}
                                value={field.validationRules.maxLength ?? ""}
                                onChange={(e) =>
                                  onUpdateField({
                                    ...field,
                                    validationRules: {
                                      ...field.validationRules,
                                      maxLength: parseOptionalNumber(
                                        e.target.value
                                      ),
                                    },
                                  })
                                }
                                placeholder="None"
                              />
                            </div>
                          </>
                        )}

                        {field.fieldType === "number" && (
                          <>
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-ink-900">
                                Minimum Value
                              </label>
                              <Input
                                type="number"
                                value={field.validationRules.min ?? ""}
                                onChange={(e) =>
                                  onUpdateField({
                                    ...field,
                                    validationRules: {
                                      ...field.validationRules,
                                      min: parseOptionalNumber(e.target.value),
                                    },
                                  })
                                }
                                placeholder="No min"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs font-semibold text-ink-900">
                                Maximum Value
                              </label>
                              <Input
                                type="number"
                                value={field.validationRules.max ?? ""}
                                onChange={(e) =>
                                  onUpdateField({
                                    ...field,
                                    validationRules: {
                                      ...field.validationRules,
                                      max: parseOptionalNumber(e.target.value),
                                    },
                                  })
                                }
                                placeholder="No max"
                              />
                            </div>
                          </>
                        )}
                      </div>

                      {/* Choice Options Manager */}
                      {isChoice && (
                        <FieldOptionsEditor
                          fieldId={field.id}
                          options={field.options}
                          onChange={(nextOptions) =>
                            onUpdateField({
                              ...field,
                              options: nextOptions,
                            })
                          }
                        />
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete / Archive Field Confirmation Dialog */}
      <Dialog
        open={Boolean(pendingDeleteField)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteField(null);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg text-[var(--status-error-text)]">
              <AlertTriangle className="h-5 w-5" />
              {(pendingDeleteField?.answerCount ?? 0) > 0
                ? "Archive field?"
                : "Delete field?"}
            </DialogTitle>
            <DialogDescription>
              {(pendingDeleteField?.answerCount ?? 0) > 0 ? (
                <>
                  <strong className="font-semibold text-ink-900">
                    {pendingDeleteField?.label}
                  </strong>{" "}
                  already has{" "}
                  <strong>{pendingDeleteField?.answerCount}</strong> historical
                  attendee response(s). Removing it from the active list will
                  archive (`is_enabled = false`) it upon saving to preserve
                  registration answer history.
                </>
              ) : (
                <>
                  This will remove{" "}
                  <strong className="font-semibold text-ink-900">
                    {pendingDeleteField?.label}
                  </strong>{" "}
                  from your registration form. Changes take effect permanently
                  after clicking Save Changes.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPendingDeleteField(null)}
            >
              Keep Field
            </Button>
            <Button
              type="button"
              variant="ink"
              size="sm"
              className="bg-[#B42318] hover:bg-[#911C13]"
              onClick={() => {
                if (pendingDeleteField) {
                  onDeleteField(pendingDeleteField.id);
                }
                setPendingDeleteField(null);
              }}
            >
              {(pendingDeleteField?.answerCount ?? 0) > 0
                ? "Archive Field"
                : "Delete Field"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
