import { z } from "zod";
import {
  ALLOWED_PARTICIPANT_FILE_MIMES,
  CHOICE_FIELD_TYPES,
  REGISTRATION_FIELD_TYPES,
  type AllowedParticipantFileMime,
  type DynamicAnswerValue,
  type FieldValidationRules,
  type RegistrationFieldConfig,
  type RegistrationFieldType,
  type UploadedFileAnswer,
} from "@/types/registration-form";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const FIELD_KEY_REGEX = /^[a-z][a-z0-9_]*$/;
export const INTERNATIONAL_PHONE_REGEX = /^\+?[0-9\s\-().]{7,24}$/;

export const MAX_FORM_TITLE_LENGTH = 140;
export const MAX_FORM_DESCRIPTION_LENGTH = 600;
export const MAX_FORM_FIELDS = 40;
export const MAX_FIELD_KEY_LENGTH = 64;
export const MAX_FIELD_LABEL_LENGTH = 120;
export const MAX_PLACEHOLDER_LENGTH = 160;
export const MAX_HELPER_TEXT_LENGTH = 300;
export const MAX_DEFAULT_VALUE_LENGTH = 200;
export const MAX_CHOICE_OPTIONS = 50;
export const MAX_OPTION_TEXT_LENGTH = 120;

export function isChoiceFieldType(type: RegistrationFieldType): boolean {
  return (CHOICE_FIELD_TYPES as readonly string[]).includes(type);
}

export function slugifyFieldKey(label: string): string {
  const normalized = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");

  const withLeadingLetter = /^[a-z]/.test(normalized)
    ? normalized
    : `field_${normalized || "item"}`;

  const truncated = withLeadingLetter
    .slice(0, MAX_FIELD_KEY_LENGTH - 6)
    .replace(/_+$/g, "");

  return FIELD_KEY_REGEX.test(truncated) ? truncated : "custom_field";
}

export function ensureUniqueFieldKey(
  desiredBase: string,
  existingKeys: Iterable<string>
): string {
  const taken = new Set(Array.from(existingKeys, (k) => k.toLowerCase()));
  const base = slugifyFieldKey(desiredBase);

  if (!taken.has(base)) {
    return base;
  }

  let counter = 2;
  while (counter < 1000) {
    const candidate = `${base.slice(0, MAX_FIELD_KEY_LENGTH - 5)}_${counter}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
    counter += 1;
  }

  return `${base.slice(0, 48)}_${Date.now().toString(36)}`;
}

export function isValidInternationalPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!INTERNATIONAL_PHONE_REGEX.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function isValidIsoCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

const optionalFiniteInt = z
  .number()
  .int()
  .min(0)
  .max(5000)
  .nullable()
  .optional();

const optionalFiniteNumber = z
  .number()
  .finite()
  .min(-1_000_000_000)
  .max(1_000_000_000)
  .nullable()
  .optional();

export const fieldValidationRulesSchema = z
  .object({
    placeholder: z
      .string()
      .trim()
      .max(
        MAX_PLACEHOLDER_LENGTH,
        `Placeholder must be ${MAX_PLACEHOLDER_LENGTH} characters or fewer.`
      ),
    helperText: z
      .string()
      .trim()
      .max(
        MAX_HELPER_TEXT_LENGTH,
        `Helper text must be ${MAX_HELPER_TEXT_LENGTH} characters or fewer.`
      ),
    defaultValue: z
      .string()
      .trim()
      .max(
        MAX_DEFAULT_VALUE_LENGTH,
        `Default value must be ${MAX_DEFAULT_VALUE_LENGTH} characters or fewer.`
      ),
    minLength: optionalFiniteInt,
    maxLength: optionalFiniteInt,
    min: optionalFiniteNumber,
    max: optionalFiniteNumber,
    allowedFileTypes: z
      .array(z.enum(ALLOWED_PARTICIPANT_FILE_MIMES))
      .max(4)
      .nullable()
      .optional(),
    maxFileSizeMb: z.number().int().min(1).max(5).nullable().optional(),
  })
  .superRefine((rules, ctx) => {
    if (
      typeof rules.minLength === "number" &&
      typeof rules.maxLength === "number" &&
      rules.maxLength < rules.minLength
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["maxLength"],
        message: "Maximum length cannot be less than minimum length.",
      });
    }

    if (
      typeof rules.min === "number" &&
      typeof rules.max === "number" &&
      rules.max < rules.min
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["max"],
        message: "Maximum numeric value cannot be less than minimum value.",
      });
    }
  });

export const registrationFieldConfigSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    fieldKey: z
      .string()
      .trim()
      .min(2, "Field key must be at least 2 characters.")
      .max(
        MAX_FIELD_KEY_LENGTH,
        `Field key must be ${MAX_FIELD_KEY_LENGTH} characters or fewer.`
      )
      .regex(
        FIELD_KEY_REGEX,
        "Field key must start with a lowercase letter and contain only lowercase letters, numbers, and underscores."
      ),
    label: z
      .string()
      .trim()
      .min(1, "Field label is required.")
      .max(
        MAX_FIELD_LABEL_LENGTH,
        `Field label must be ${MAX_FIELD_LABEL_LENGTH} characters or fewer.`
      ),
    fieldType: z.enum(REGISTRATION_FIELD_TYPES),
    isRequired: z.boolean(),
    options: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Choice options cannot be blank.")
          .max(
            MAX_OPTION_TEXT_LENGTH,
            `Option text must be ${MAX_OPTION_TEXT_LENGTH} characters or fewer.`
          )
      )
      .max(
        MAX_CHOICE_OPTIONS,
        `Maximum ${MAX_CHOICE_OPTIONS} options allowed per field.`
      ),
    validationRules: fieldValidationRulesSchema,
    sortOrder: z.number().int().min(0).max(500),
    isEnabled: z.boolean(),
  })
  .superRefine((field, ctx) => {
    if (isChoiceFieldType(field.fieldType)) {
      if (field.options.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: `Add at least one option for "${field.label}".`,
        });
        return;
      }

      const seen = new Set<string>();
      for (let i = 0; i < field.options.length; i += 1) {
        const option = field.options[i] ?? "";
        const normalized = option.trim().toLowerCase();
        if (seen.has(normalized)) {
          ctx.addIssue({
            code: "custom",
            path: ["options", i],
            message: `Duplicate option "${option}" in "${field.label}".`,
          });
        }
        seen.add(normalized);
      }
    }

    const defaultVal = field.validationRules.defaultValue.trim();
    if (defaultVal.length > 0) {
      if (
        field.fieldType === "email" &&
        !z.string().email().safeParse(defaultVal).success
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["validationRules", "defaultValue"],
          message: `Default value for "${field.label}" must be a valid email address.`,
        });
      } else if (
        field.fieldType === "phone" &&
        !isValidInternationalPhone(defaultVal)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["validationRules", "defaultValue"],
          message: `Default value for "${field.label}" must be a valid phone number.`,
        });
      } else if (
        field.fieldType === "number" &&
        Number.isNaN(Number(defaultVal))
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["validationRules", "defaultValue"],
          message: `Default value for "${field.label}" must be a valid number.`,
        });
      } else if (
        field.fieldType === "date" &&
        !isValidIsoCalendarDate(defaultVal)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["validationRules", "defaultValue"],
          message: `Default value for "${field.label}" must be a valid YYYY-MM-DD date.`,
        });
      }
    }
  });

export const saveRegistrationFormSchema = z
  .object({
    eventId: z.string().regex(UUID_REGEX, "Invalid event identifier."),
    formId: z.string().regex(UUID_REGEX, "Invalid form identifier."),
    title: z
      .string()
      .trim()
      .min(2, "Form title must be at least 2 characters.")
      .max(
        MAX_FORM_TITLE_LENGTH,
        `Form title must be ${MAX_FORM_TITLE_LENGTH} characters or fewer.`
      ),
    description: z
      .string()
      .trim()
      .max(
        MAX_FORM_DESCRIPTION_LENGTH,
        `Form description must be ${MAX_FORM_DESCRIPTION_LENGTH} characters or fewer.`
      ),
    isActive: z.boolean(),
    fields: z
      .array(registrationFieldConfigSchema)
      .max(MAX_FORM_FIELDS, `Maximum ${MAX_FORM_FIELDS} fields allowed.`),
  })
  .superRefine((data, ctx) => {
    const keys = new Set<string>();
    const sortOrders = new Set<number>();

    for (let i = 0; i < data.fields.length; i += 1) {
      const field = data.fields[i];
      if (!field) continue;

      if (keys.has(field.fieldKey)) {
        ctx.addIssue({
          code: "custom",
          path: ["fields", i, "fieldKey"],
          message: `Duplicate field key "${field.fieldKey}".`,
        });
      }
      keys.add(field.fieldKey);

      if (sortOrders.has(field.sortOrder)) {
        ctx.addIssue({
          code: "custom",
          path: ["fields", i, "sortOrder"],
          message: `Duplicate sort order ${field.sortOrder}.`,
        });
      }
      sortOrders.add(field.sortOrder);
    }
  });

export type SaveRegistrationFormPayload = z.infer<
  typeof saveRegistrationFormSchema
>;

export function isUploadedFileAnswer(
  value: unknown
): value is UploadedFileAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const rec = value as Record<string, unknown>;
  return (
    typeof rec.path === "string" &&
    rec.path.trim().length > 0 &&
    typeof rec.fileName === "string" &&
    rec.fileName.trim().length > 0 &&
    typeof rec.mimeType === "string" &&
    typeof rec.sizeBytes === "number" &&
    Number.isFinite(rec.sizeBytes) &&
    rec.sizeBytes > 0
  );
}

/**
 * Reusable dynamic participant answer validator for both Part 8 live preview
 * testing and Part 11 server-side registration submission validation.
 */
export function validateDynamicFieldValue(
  field: RegistrationFieldConfig,
  rawValue: DynamicAnswerValue | undefined
): string | null {
  if (!field.isEnabled) {
    return null;
  }

  if (field.fieldType === "file") {
    if (
      rawValue === null ||
      rawValue === undefined ||
      (typeof rawValue === "string" && rawValue.trim().length === 0)
    ) {
      return field.isRequired ? `Please upload a file for ${field.label}.` : null;
    }
    if (!isUploadedFileAnswer(rawValue)) {
      return `Invalid file attachment reference for ${field.label}.`;
    }

    const allowedMimes: readonly string[] =
      field.validationRules.allowedFileTypes &&
      field.validationRules.allowedFileTypes.length > 0
        ? field.validationRules.allowedFileTypes
        : ALLOWED_PARTICIPANT_FILE_MIMES;

    if (!allowedMimes.includes(rawValue.mimeType.toLowerCase())) {
      return `Unsupported file type uploaded for ${field.label}.`;
    }

    const maxMb = Math.min(
      5,
      Math.max(1, field.validationRules.maxFileSizeMb ?? 5)
    );
    if (rawValue.sizeBytes <= 0 || rawValue.sizeBytes > maxMb * 1024 * 1024) {
      return `${field.label} exceeds the ${maxMb} MB file size limit.`;
    }
    if (rawValue.path.includes("..")) {
      return `Invalid file path for ${field.label}.`;
    }
    return null;
  }

  if (field.fieldType === "checkbox") {
    const selected = Array.isArray(rawValue)
      ? rawValue.map((v) => v.trim()).filter((v) => v.length > 0)
      : [];

    if (field.options.length === 0) {
      return field.isRequired
        ? `${field.label} has no configured options yet.`
        : null;
    }

    if (field.isRequired && selected.length === 0) {
      return `Select at least one option for ${field.label}.`;
    }

    const allowed = new Set(field.options);
    for (const val of selected) {
      if (!allowed.has(val)) {
        return `Invalid choice selected for ${field.label}.`;
      }
    }
    return null;
  }

  const strValue = typeof rawValue === "string" ? rawValue.trim() : "";

  if (strValue.length === 0) {
    return field.isRequired ? `${field.label} is required.` : null;
  }

  const rules = field.validationRules;

  switch (field.fieldType) {
    case "short_text":
    case "long_text": {
      if (typeof rules.minLength === "number" && strValue.length < rules.minLength) {
        return `${field.label} must be at least ${rules.minLength} characters.`;
      }
      if (typeof rules.maxLength === "number" && strValue.length > rules.maxLength) {
        return `${field.label} must be ${rules.maxLength} characters or fewer.`;
      }
      return null;
    }

    case "email": {
      if (!z.string().email().safeParse(strValue).success) {
        return `Enter a valid email address for ${field.label}.`;
      }
      return null;
    }

    case "phone": {
      if (!isValidInternationalPhone(strValue)) {
        return `Enter a valid phone number (7–15 digits, international formats supported) for ${field.label}.`;
      }
      return null;
    }

    case "number": {
      const parsed = Number(strValue);
      if (Number.isNaN(parsed) || !Number.isFinite(parsed)) {
        return `${field.label} must be a valid number.`;
      }
      if (typeof rules.min === "number" && parsed < rules.min) {
        return `${field.label} must be at least ${rules.min}.`;
      }
      if (typeof rules.max === "number" && parsed > rules.max) {
        return `${field.label} must be ${rules.max} or less.`;
      }
      return null;
    }

    case "dropdown":
    case "radio": {
      if (field.options.length === 0) {
        return `${field.label} has no configured options yet.`;
      }
      if (!field.options.includes(strValue)) {
        return `Select a valid option for ${field.label}.`;
      }
      return null;
    }

    case "date": {
      if (!isValidIsoCalendarDate(strValue)) {
        return `Enter a valid date for ${field.label}.`;
      }
      return null;
    }
  }
}

export function validateDynamicFormSubmission(
  fields: RegistrationFieldConfig[],
  values: Record<string, DynamicAnswerValue | undefined>
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    if (!field.isEnabled) continue;
    const err = validateDynamicFieldValue(field, values[field.fieldKey]);
    if (err) {
      errors[field.fieldKey] = err;
    }
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function asObject(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asOptionalNum(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function normalizeFieldValidationRules(
  rawRules: unknown
): FieldValidationRules {
  const rec = asObject(rawRules);
  const rawAllowedTypes = Array.isArray(rec.allowedFileTypes)
    ? rec.allowedFileTypes.filter(
        (item): item is AllowedParticipantFileMime =>
          typeof item === "string" &&
          (ALLOWED_PARTICIPANT_FILE_MIMES as readonly string[]).includes(item)
      )
    : null;
  const rawMaxMb = asOptionalNum(rec.maxFileSizeMb);

  return {
    placeholder: typeof rec.placeholder === "string" ? rec.placeholder : "",
    helperText: typeof rec.helperText === "string" ? rec.helperText : "",
    defaultValue: typeof rec.defaultValue === "string" ? rec.defaultValue : "",
    minLength: asOptionalNum(rec.minLength),
    maxLength: asOptionalNum(rec.maxLength),
    min: asOptionalNum(rec.min),
    max: asOptionalNum(rec.max),
    allowedFileTypes:
      rawAllowedTypes && rawAllowedTypes.length > 0 ? rawAllowedTypes : null,
    maxFileSizeMb:
      rawMaxMb !== null ? Math.min(5, Math.max(1, Math.round(rawMaxMb))) : null,
  };
}

export function normalizeRegistrationField(rawRow: {
  id: string;
  field_key: string;
  label: string;
  field_type: string;
  is_required: boolean;
  options: unknown;
  validation_rules: unknown;
  sort_order: number;
  is_enabled: boolean;
  answerCount?: number;
}): RegistrationFieldConfig | null {
  if (
    !(REGISTRATION_FIELD_TYPES as readonly string[]).includes(rawRow.field_type)
  ) {
    return null;
  }

  const fieldType = rawRow.field_type as RegistrationFieldType;
  const rawOptions = Array.isArray(rawRow.options) ? rawRow.options : [];
  const options = isChoiceFieldType(fieldType)
    ? rawOptions
        .filter((opt): opt is string => typeof opt === "string")
        .map((opt) => opt.trim())
        .filter((opt) => opt.length > 0)
        .slice(0, MAX_CHOICE_OPTIONS)
    : [];

  return {
    id: rawRow.id,
    fieldKey: rawRow.field_key,
    label: rawRow.label,
    fieldType,
    isRequired: Boolean(rawRow.is_required),
    options,
    validationRules: normalizeFieldValidationRules(rawRow.validation_rules),
    sortOrder: Math.max(0, rawRow.sort_order),
    isEnabled: Boolean(rawRow.is_enabled),
    answerCount: rawRow.answerCount,
  };
}
