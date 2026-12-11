import { z } from "zod";
import { validateEventSlug } from "@/lib/publishing/slug";
import {
  isUploadedFileAnswer,
  validateDynamicFormSubmission,
} from "@/lib/registration-form/validation";
import { isValidParticipantUploadPathForEvent } from "@/lib/supabase/storage";
import {
  ALLOWED_PARTICIPANT_FILE_MIMES,
  type AllowedParticipantFileMime,
  type DynamicAnswerValue,
  type RegistrationFieldConfig,
} from "@/types/registration-form";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_PUBLIC_ANSWER_ENTRIES = 50;
export const MAX_SINGLE_ANSWER_LENGTH = 5000;
export const MAX_CHECKBOX_SELECTED_ITEMS = 50;

const uploadedFileAnswerSchema = z
  .object({
    path: z.string().trim().min(1).max(500),
    fileName: z.string().trim().min(1).max(200),
    mimeType: z.enum(ALLOWED_PARTICIPANT_FILE_MIMES),
    sizeBytes: z
      .number()
      .int()
      .positive()
      .max(5 * 1024 * 1024),
  })
  .strict();

const answerValueSchema = z.union([
  z
    .string()
    .max(
      MAX_SINGLE_ANSWER_LENGTH,
      `Response cannot exceed ${MAX_SINGLE_ANSWER_LENGTH} characters.`
    ),
  z
    .array(z.string().max(300))
    .max(MAX_CHECKBOX_SELECTED_ITEMS, "Too many selected options."),
  uploadedFileAnswerSchema,
  z.null(),
]);

export const publicRegistrationSubmissionSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .refine((s) => validateEventSlug(s).ok, "Invalid event link."),
    ticketCategoryId: z
      .string()
      .trim()
      .regex(UUID_REGEX, "Select a valid ticket category."),
    idempotencyKey: z
      .string()
      .trim()
      .min(8, "Invalid submission token.")
      .max(128, "Invalid submission token."),
    honeypot: z.string().max(200).optional().default(""),
    fallbackName: z.string().trim().max(200).optional(),
    fallbackEmail: z.string().trim().max(320).optional(),
    answers: z
      .record(z.string().min(1).max(80), answerValueSchema)
      .refine(
        (rec) => Object.keys(rec).length <= MAX_PUBLIC_ANSWER_ENTRIES,
        "Too many form fields submitted."
      ),
  })
  .strict();

export type PublicRegistrationSubmissionInput = z.infer<
  typeof publicRegistrationSubmissionSchema
>;

/**
 * Checks whether the active saved registration form already includes dedicated
 * attendee name and email fields so the public UI only adds fallback inputs when
 * an organizer removed them.
 */
export function detectCoreFormContactFields(
  enabledFields: RegistrationFieldConfig[]
): {
  nameField: RegistrationFieldConfig | null;
  emailField: RegistrationFieldConfig | null;
  phoneField: RegistrationFieldConfig | null;
} {
  const active = enabledFields.filter((f) => f.isEnabled);

  const nameField =
    active.find((f) => f.fieldKey === "full_name") ??
    active.find(
      (f) =>
        f.fieldType === "short_text" &&
        (/(?:^|_)name$/i.test(f.fieldKey) || /full\s*name/i.test(f.label))
    ) ??
    null;

  const emailField = active.find((f) => f.fieldType === "email") ?? null;
  const phoneField = active.find((f) => f.fieldType === "phone") ?? null;

  return { nameField, emailField, phoneField };
}

export interface ValidatedSubmissionPayload {
  participantName: string;
  participantEmail: string;
  participantPhone: string | null;
  rpcAnswers: Array<{
    registration_field_id: string;
    field_key: string;
    answer: DynamicAnswerValue;
  }>;
}

export type ServerSubmissionValidationResult =
  | { ok: true; data: ValidatedSubmissionPayload }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string>;
      code: "validation_error" | "invalid_field";
    };

/**
 * Re-validates every submitted registration answer strictly against the saved
 * active database fields, rejecting unknown/forged/disabled keys and preserving
 * normalized snapshot payloads for PostgreSQL persistence.
 */
export function validateAndPreparePublicRegistration(params: {
  enabledFields: RegistrationFieldConfig[];
  answers: Record<string, DynamicAnswerValue>;
  fallbackName?: string;
  fallbackEmail?: string;
  organizationId?: string;
  eventId?: string;
}): ServerSubmissionValidationResult {
  const {
    enabledFields,
    answers,
    fallbackName,
    fallbackEmail,
    organizationId,
    eventId,
  } = params;

  const activeFields = enabledFields
    .filter((f) => f.isEnabled)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (activeFields.length === 0) {
    return {
      ok: false,
      code: "invalid_field",
      error: "Registration form has no active fields.",
    };
  }

  const allowedKeys = new Set(activeFields.map((f) => f.fieldKey));
  for (const submittedKey of Object.keys(answers)) {
    if (!allowedKeys.has(submittedKey)) {
      return {
        ok: false,
        code: "invalid_field",
        error:
          "Submitted form payload contains an unknown or disabled field. Refresh the page and retry.",
      };
    }
  }

  const dynamicValidation = validateDynamicFormSubmission(activeFields, answers);
  if (!dynamicValidation.valid) {
    const firstMsg =
      Object.values(dynamicValidation.errors)[0] ??
      "Please review highlighted registration fields.";
    return {
      ok: false,
      code: "validation_error",
      error: firstMsg,
      fieldErrors: dynamicValidation.errors,
    };
  }

  const { nameField, emailField, phoneField } =
    detectCoreFormContactFields(activeFields);

  const rawName = nameField
    ? typeof answers[nameField.fieldKey] === "string"
      ? (answers[nameField.fieldKey] as string).trim()
      : ""
    : (fallbackName ?? "").trim();

  const rawEmail = emailField
    ? typeof answers[emailField.fieldKey] === "string"
      ? (answers[emailField.fieldKey] as string).trim().toLowerCase()
      : ""
    : (fallbackEmail ?? "").trim().toLowerCase();

  const rawPhone =
    phoneField && typeof answers[phoneField.fieldKey] === "string"
      ? (answers[phoneField.fieldKey] as string).trim() || null
      : null;

  const fieldErrors: Record<string, string> = {};
  if (rawName.length < 2 || rawName.length > 200) {
    const targetKey = nameField?.fieldKey ?? "__core_name";
    fieldErrors[targetKey] = "Participant full name is required (at least 2 characters).";
  }
  if (!z.string().email().safeParse(rawEmail).success) {
    const targetKey = emailField?.fieldKey ?? "__core_email";
    fieldErrors[targetKey] = "A valid participant email address is required.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      code: "validation_error",
      error: Object.values(fieldErrors)[0]!,
      fieldErrors,
    };
  }

  const rpcAnswers = activeFields.map((field) => {
    const rawVal = answers[field.fieldKey];
    let normalizedAnswer: DynamicAnswerValue = "";

    if (field.fieldType === "checkbox") {
      normalizedAnswer = Array.isArray(rawVal)
        ? rawVal.map((v) => v.trim()).filter((v) => v.length > 0)
        : [];
    } else if (field.fieldType === "file") {
      normalizedAnswer = isUploadedFileAnswer(rawVal)
        ? {
            path: rawVal.path.trim(),
            fileName: rawVal.fileName.trim(),
            mimeType: rawVal.mimeType
              .toLowerCase()
              .trim() as AllowedParticipantFileMime,
            sizeBytes: Math.round(rawVal.sizeBytes),
          }
        : null;
    } else {
      normalizedAnswer = typeof rawVal === "string" ? rawVal.trim() : "";
    }

    return {
      registration_field_id: field.id,
      field_key: field.fieldKey,
      answer: normalizedAnswer,
    };
  });

  if (organizationId && eventId) {
    for (const field of activeFields) {
      if (field.fieldType !== "file") continue;
      const val = answers[field.fieldKey];
      if (!isUploadedFileAnswer(val)) continue;
      if (
        !isValidParticipantUploadPathForEvent(
          val.path.trim(),
          organizationId,
          eventId
        )
      ) {
        return {
          ok: false,
          code: "validation_error",
          error: `Uploaded file path for ${field.label} does not belong to this event.`,
          fieldErrors: {
            [field.fieldKey]: "Invalid upload path for this event.",
          },
        };
      }
    }
  }

  return {
    ok: true,
    data: {
      participantName: rawName,
      participantEmail: rawEmail,
      participantPhone: rawPhone,
      rpcAnswers,
    },
  };
}
