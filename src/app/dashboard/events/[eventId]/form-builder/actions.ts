"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  isChoiceFieldType,
  saveRegistrationFormSchema,
  type SaveRegistrationFormPayload,
} from "@/lib/registration-form/validation";

export type SaveRegistrationFormResult =
  | {
      ok: true;
      idMap: Record<string, string>;
      archivedFieldIds: string[];
      archivedNotice?: string;
      savedAt: string;
    }
  | {
      ok: false;
      code:
        | "validation_error"
        | "unauthenticated"
        | "missing_organization"
        | "organization_restricted"
        | "not_found"
        | "duplicate_field_key"
        | "database_error"
        | "partial_save_error";
      error: string;
      fieldErrors?: Record<string, string>;
    };

async function requireActiveOrganizationContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false as const,
      code: "unauthenticated" as const,
      error: "Your session has expired. Please sign in again before saving.",
    };
  }

  const { data: orgRow, error: orgError } = await supabase
    .from("organizations")
    .select("id, status")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (orgError) {
    return {
      ok: false as const,
      code: "database_error" as const,
      error: "Unable to verify your organization workspace. Please retry.",
    };
  }

  if (!orgRow) {
    return {
      ok: false as const,
      code: "missing_organization" as const,
      error: "Complete your organization setup before editing forms.",
    };
  }

  if (orgRow.status !== "active") {
    return {
      ok: false as const,
      code: "organization_restricted" as const,
      error: `Your organization account is currently ${orgRow.status}. Changes are disabled.`,
    };
  }

  return {
    ok: true as const,
    supabase,
    organizationId: orgRow.id,
  };
}

function formatZodIssues(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

/**
 * Saves registration form metadata (`registration_forms`) and ordered fields
 * (`registration_fields`) for an authenticated active organization's event.
 * Verifies ownership of event, form, and every existing field ID, and
 * archives (`is_enabled = false`) any removed fields that already have
 * historical `registration_answers` rows rather than hard-deleting them.
 */
export async function saveRegistrationFormAction(
  input: SaveRegistrationFormPayload
): Promise<SaveRegistrationFormResult> {
  const parsed = saveRegistrationFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation_error",
      error:
        parsed.error.issues[0]?.message ??
        "Please fix the highlighted form configuration errors before saving.",
      fieldErrors: formatZodIssues(parsed.error),
    };
  }

  const data = parsed.data;
  const auth = await requireActiveOrganizationContext();
  if (!auth.ok) {
    return auth;
  }

  const { supabase, organizationId } = auth;

  // 1. Verify the event belongs to the authenticated active organization.
  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select("id")
    .eq("id", data.eventId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (eventError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to verify event ownership right now. Please retry.",
    };
  }

  if (!eventRow) {
    return {
      ok: false,
      code: "not_found",
      error: "Event not found for your active organization.",
    };
  }

  // 2. Verify the registration form belongs to the verified event.
  const { data: formRow, error: formError } = await supabase
    .from("registration_forms")
    .select("id, event_id")
    .eq("id", data.formId)
    .eq("event_id", eventRow.id)
    .maybeSingle();

  if (formError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to verify registration form ownership right now.",
    };
  }

  if (!formRow) {
    return {
      ok: false,
      code: "not_found",
      error: "Registration form record not found for this event.",
    };
  }

  // 3. Snapshot all existing fields currently belonging to this form.
  const { data: existingRows, error: existingError } = await supabase
    .from("registration_fields")
    .select("id, field_key, is_enabled")
    .eq("registration_form_id", formRow.id);

  if (existingError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to load existing form fields before saving.",
    };
  }

  const existingIdSet = new Set((existingRows ?? []).map((row) => row.id));
  const retainedExistingIds = new Set<string>();
  for (const field of data.fields) {
    if (existingIdSet.has(field.id)) {
      retainedExistingIds.add(field.id);
    }
  }

  // Identify omitted existing fields and check whether any have submitted answers.
  const omittedExistingIds = Array.from(existingIdSet).filter(
    (id) => !retainedExistingIds.has(id)
  );

  const idsToArchive: string[] = [];
  const idsToDelete: string[] = [];

  for (const omittedId of omittedExistingIds) {
    const { count: answerCount, error: ansError } = await supabase
      .from("registration_answers")
      .select("id", { count: "exact", head: true })
      .eq("registration_field_id", omittedId);

    if (ansError) {
      return {
        ok: false,
        code: "database_error",
        error:
          "Unable to verify historical attendee answers before removing fields.",
      };
    }

    if ((answerCount ?? 0) > 0) {
      idsToArchive.push(omittedId);
    } else {
      idsToDelete.push(omittedId);
    }
  }

  // Ensure retained/new keys do not collide with any archived field keys.
  const archivedKeys = new Set(
    (existingRows ?? [])
      .filter((r) => idsToArchive.includes(r.id))
      .map((r) => r.field_key.toLowerCase())
  );

  for (const field of data.fields) {
    if (archivedKeys.has(field.fieldKey.toLowerCase())) {
      return {
        ok: false,
        code: "duplicate_field_key",
        error: `Field key "${field.fieldKey}" belongs to an archived field with attendee answers. Choose a distinct field key.`,
      };
    }
  }

  // 4. Update registration_forms settings.
  const { error: updateFormError } = await supabase
    .from("registration_forms")
    .update({
      title: data.title.trim(),
      description: data.description.trim() || null,
      is_active: data.isActive,
    })
    .eq("id", formRow.id)
    .eq("event_id", eventRow.id);

  if (updateFormError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to save registration form settings. Your edits remain intact.",
    };
  }

  // 5. Delete un-answered removed fields before updates/inserts so freed
  // `field_key` values remain reusable without unique constraint conflicts.
  if (idsToDelete.length > 0) {
    const { error: deleteUnusedError } = await supabase
      .from("registration_fields")
      .delete()
      .eq("registration_form_id", formRow.id)
      .in("id", idsToDelete);

    if (deleteUnusedError) {
      return {
        ok: false,
        code: "partial_save_error",
        error:
          "Unable to remove deleted form fields safely. Your in-memory edits are preserved; please retry.",
      };
    }
  }

  // 6. Archive answered omitted fields (`is_enabled = false`) to preserve data.
  for (let i = 0; i < idsToArchive.length; i += 1) {
    const archivedId = idsToArchive[i];
    if (!archivedId) continue;

    const { error: archiveError } = await supabase
      .from("registration_fields")
      .update({
        is_enabled: false,
        sort_order: data.fields.length + i,
      })
      .eq("id", archivedId)
      .eq("registration_form_id", formRow.id);

    if (archiveError) {
      return {
        ok: false,
        code: "partial_save_error",
        error:
          "Failed while archiving a field with historical responses. Please retry saving.",
      };
    }
  }

  // 7. Update retained owned fields and insert newly added fields.
  const idMap: Record<string, string> = {};

  for (let index = 0; index < data.fields.length; index += 1) {
    const field = data.fields[index];
    if (!field) continue;

    const sanitizedOptions = isChoiceFieldType(field.fieldType)
      ? field.options.map((opt) => opt.trim())
      : [];

    if (existingIdSet.has(field.id)) {
      const { data: updatedField, error: updateFieldError } = await supabase
        .from("registration_fields")
        .update({
          field_key: field.fieldKey,
          label: field.label.trim(),
          field_type: field.fieldType,
          is_required: field.isRequired,
          options: sanitizedOptions,
          validation_rules: field.validationRules,
          sort_order: index,
          is_enabled: field.isEnabled,
        })
        .eq("id", field.id)
        .eq("registration_form_id", formRow.id)
        .select("id")
        .maybeSingle();

      if (updateFieldError || !updatedField) {
        return {
          ok: false,
          code:
            updateFieldError?.code === "23505"
              ? "duplicate_field_key"
              : "database_error",
          error:
            updateFieldError?.code === "23505"
              ? `Duplicate field key "${field.fieldKey}". Ensure every field key is unique.`
              : `Unable to save field "${field.label}". Your edits remain intact; please retry.`,
        };
      }
    } else {
      const { data: insertedField, error: insertFieldError } = await supabase
        .from("registration_fields")
        .insert({
          registration_form_id: formRow.id,
          field_key: field.fieldKey,
          label: field.label.trim(),
          field_type: field.fieldType,
          is_required: field.isRequired,
          options: sanitizedOptions,
          validation_rules: field.validationRules,
          sort_order: index,
          is_enabled: field.isEnabled,
        })
        .select("id")
        .single();

      if (insertFieldError || !insertedField) {
        return {
          ok: false,
          code:
            insertFieldError?.code === "23505"
              ? "duplicate_field_key"
              : "database_error",
          error:
            insertFieldError?.code === "23505"
              ? `Duplicate field key "${field.fieldKey}". Ensure every field key is unique.`
              : `Unable to save new field "${field.label}". Your edits remain intact; please retry.`,
        };
      }

      idMap[field.id] = insertedField.id;
    }
  }

  revalidatePath(`/dashboard/events/${eventRow.id}/form-builder`);
  revalidatePath(`/dashboard/events/${eventRow.id}/page-builder`);
  revalidatePath(`/dashboard/events/${eventRow.id}/edit`);

  return {
    ok: true,
    idMap,
    archivedFieldIds: idsToArchive,
    archivedNotice:
      idsToArchive.length > 0
        ? `${idsToArchive.length} removed field(s) already have attendee answers and were archived (disabled) to preserve historical records.`
        : undefined,
    savedAt: new Date().toISOString(),
  };
}
