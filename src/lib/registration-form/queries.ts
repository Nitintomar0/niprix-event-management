import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { formatEventDateRange } from "@/lib/events/formatting";
import { createDefaultRegistrationFields } from "@/lib/registration-form/defaults";
import {
  UUID_REGEX,
  normalizeRegistrationField,
} from "@/lib/registration-form/validation";
import type {
  RegistrationFieldConfig,
  RegistrationFormDefinition,
  RegistrationFormEventContext,
} from "@/types/registration-form";

const ANSWER_COUNT_CONCURRENCY = 5;

export type EventRegistrationFormLoadResult =
  | {
      ok: true;
      event: RegistrationFormEventContext;
      form: RegistrationFormDefinition;
    }
  | {
      ok: false;
      kind:
        | "unauthenticated"
        | "missing_organization"
        | "restricted"
        | "not_found"
        | "database_error";
      accountEmail?: string;
      organizationName?: string;
      organizationStatus?: "inactive" | "suspended";
    };

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const idx = nextIndex;
        nextIndex += 1;
        const item = items[idx];
        if (item !== undefined) {
          results[idx] = await worker(item);
        }
      }
    })
  );
  return results;
}

/**
 * Loads an event's saved registration form (read-only, no auto-initialization).
 * Used by Part 7 Landing Page Builder preview and reusable future views.
 */
export async function getSavedEventRegistrationForm(
  supabase: SupabaseClient,
  eventId: string
): Promise<RegistrationFormDefinition | null> {
  if (!UUID_REGEX.test(eventId)) return null;

  const { data: formRow, error: formError } = await supabase
    .from("registration_forms")
    .select("id, event_id, title, description, is_active")
    .eq("event_id", eventId)
    .maybeSingle();

  if (formError || !formRow) {
    return null;
  }

  const { data: fieldRows, error: fieldsError } = await supabase
    .from("registration_fields")
    .select(
      "id, field_key, label, field_type, is_required, options, validation_rules, sort_order, is_enabled"
    )
    .eq("registration_form_id", formRow.id)
    .eq("is_enabled", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (fieldsError) {
    return null;
  }

  const fields: RegistrationFieldConfig[] = (fieldRows ?? [])
    .map((row) => normalizeRegistrationField(row))
    .filter((f): f is RegistrationFieldConfig => f !== null);

  return {
    id: formRow.id,
    eventId: formRow.event_id,
    title: formRow.title,
    description: formRow.description ?? "",
    isActive: formRow.is_active,
    fields,
  };
}

/**
 * Loads an event's registration form builder configuration with strict
 * authenticated active-organization verification and idempotent default seeding.
 */
export async function getEventRegistrationFormBuilderData(
  eventId: string
): Promise<EventRegistrationFormLoadResult> {
  if (!UUID_REGEX.test(eventId)) {
    return { ok: false, kind: "not_found" };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, kind: "unauthenticated" };
  }

  const { data: orgRow, error: orgError } = await supabase
    .from("organizations")
    .select("id, organization_name, status")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (orgError) {
    return { ok: false, kind: "database_error" };
  }

  if (!orgRow) {
    return { ok: false, kind: "missing_organization" };
  }

  if (orgRow.status !== "active") {
    return {
      ok: false,
      kind: "restricted",
      accountEmail: user.email ?? "",
      organizationName: orgRow.organization_name,
      organizationStatus:
        orgRow.status === "suspended" ? "suspended" : "inactive",
    };
  }

  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select(
      "id, organization_id, name, slug, category, start_at, end_at, timezone, event_mode, venue_name, status"
    )
    .eq("id", eventId)
    .eq("organization_id", orgRow.id)
    .maybeSingle();

  if (eventError) {
    return { ok: false, kind: "database_error" };
  }

  if (!eventRow) {
    return { ok: false, kind: "not_found" };
  }

  const { dateLabel, timeLabel } = formatEventDateRange(
    eventRow.start_at,
    eventRow.end_at,
    eventRow.timezone
  );

  const eventContext: RegistrationFormEventContext = {
    id: eventRow.id,
    organizationId: orgRow.id,
    organizationName: orgRow.organization_name,
    name: eventRow.name,
    slug: eventRow.slug,
    category: eventRow.category,
    dateLabel,
    timeLabel,
    eventMode: eventRow.event_mode as "online" | "offline",
    venueName: eventRow.venue_name,
    status: eventRow.status as "draft" | "published" | "cancelled",
  };

  const { data: existingForm, error: formLookupError } = await supabase
    .from("registration_forms")
    .select("id, event_id, title, description, is_active")
    .eq("event_id", eventRow.id)
    .maybeSingle();

  if (formLookupError) {
    return { ok: false, kind: "database_error" };
  }

  let formRow = existingForm;
  let createdFormHere = false;

  if (!formRow) {
    const { data: insertedForm, error: formInsertError } = await supabase
      .from("registration_forms")
      .insert({
        event_id: eventRow.id,
        title: `${eventRow.name} Registration`,
        description:
          "Complete your attendee details below to register for this event.",
        is_active: true,
      })
      .select("id, event_id, title, description, is_active")
      .single();

    if (!formInsertError && insertedForm) {
      formRow = insertedForm;
      createdFormHere = true;
    } else if (formInsertError?.code === "23505") {
      const { data: racedForm, error: raceError } = await supabase
        .from("registration_forms")
        .select("id, event_id, title, description, is_active")
        .eq("event_id", eventRow.id)
        .maybeSingle();

      if (raceError || !racedForm) {
        return { ok: false, kind: "database_error" };
      }
      formRow = racedForm;
    } else {
      return { ok: false, kind: "database_error" };
    }
  }

  if (createdFormHere) {
    const { count: existingCount, error: countError } = await supabase
      .from("registration_fields")
      .select("id", { count: "exact", head: true })
      .eq("registration_form_id", formRow.id);

    if (countError) {
      return { ok: false, kind: "database_error" };
    }

    if ((existingCount ?? 0) === 0) {
      const defaultFields = createDefaultRegistrationFields();
      const { error: seedError } = await supabase
        .from("registration_fields")
        .insert(
          defaultFields.map((field, index) => ({
            registration_form_id: formRow.id,
            field_key: field.fieldKey,
            label: field.label,
            field_type: field.fieldType,
            is_required: field.isRequired,
            options: field.options,
            validation_rules: field.validationRules,
            sort_order: index,
            is_enabled: field.isEnabled,
          }))
        );

      if (seedError) {
        return { ok: false, kind: "database_error" };
      }
    }
  }

  const { data: fieldRows, error: fieldsError } = await supabase
    .from("registration_fields")
    .select(
      "id, field_key, label, field_type, is_required, options, validation_rules, sort_order, is_enabled"
    )
    .eq("registration_form_id", formRow.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (fieldsError) {
    return { ok: false, kind: "database_error" };
  }

  const safeFieldRows = fieldRows ?? [];
  const answerCounts = await mapWithConcurrency(
    safeFieldRows,
    ANSWER_COUNT_CONCURRENCY,
    async (row) => {
      const { count, error } = await supabase
        .from("registration_answers")
        .select("id", { count: "exact", head: true })
        .eq("registration_field_id", row.id);
      return { fieldId: row.id, count, error };
    }
  );

  if (answerCounts.some((res) => Boolean(res.error))) {
    return { ok: false, kind: "database_error" };
  }

  const answerCountById = new Map<string, number>();
  for (const res of answerCounts) {
    answerCountById.set(res.fieldId, res.count ?? 0);
  }

  const fields: RegistrationFieldConfig[] = safeFieldRows
    .map((row) =>
      normalizeRegistrationField({
        ...row,
        answerCount: answerCountById.get(row.id) ?? 0,
      })
    )
    .filter((f): f is RegistrationFieldConfig => f !== null);

  return {
    ok: true,
    event: eventContext,
    form: {
      id: formRow.id,
      eventId: formRow.event_id,
      title: formRow.title,
      description: formRow.description ?? "",
      isActive: formRow.is_active,
      fields,
    },
  };
}
