"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { validateTicketAllocation } from "@/lib/tickets/capacity";
import {
  saveTicketsWorkspaceSchema,
  type SaveTicketsWorkspacePayload,
} from "@/lib/tickets/validation";

export type SaveTicketsWorkspaceResult =
  | {
      ok: true;
      idMap: Record<string, string>;
      archivedCategoryIds: string[];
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
        | "capacity_exceeded"
        | "duplicate_name"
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
      error: "Complete your organization setup before managing ticket categories.",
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
 * Persists event registration window settings (`events.timezone`,
 * `registration_start_at`, `registration_end_at`) and ticket categories
 * (`ticket_categories`) with strict server-side allocation and capacity checks.
 * Never alters `events.registration_open`, `events.status`, or `events.max_capacity`.
 */
export async function saveTicketsWorkspaceAction(
  input: SaveTicketsWorkspacePayload
): Promise<SaveTicketsWorkspaceResult> {
  const parsed = saveTicketsWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation_error",
      error:
        parsed.error.issues[0]?.message ??
        "Please fix the highlighted ticket or window validation errors.",
      fieldErrors: formatZodIssues(parsed.error),
    };
  }

  const data = parsed.data;
  const auth = await requireActiveOrganizationContext();
  if (!auth.ok) {
    return auth;
  }

  const { supabase, organizationId } = auth;

  // 1. Verify active organization owns this event and fetch authoritative capacity.
  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select("id, max_capacity")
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

  // 2. Count event non-cancelled registrations & fetch existing categories.
  const [eventRegRes, existingCatsRes] = await Promise.all([
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventRow.id)
      .neq("status", "cancelled"),
    supabase
      .from("ticket_categories")
      .select("id, name, is_active")
      .eq("event_id", eventRow.id),
  ]);

  if (eventRegRes.error || existingCatsRes.error) {
    return {
      ok: false,
      code: "database_error",
      error:
        "Unable to verify current event registrations or ticket categories. Please retry.",
    };
  }

  const existingRows = existingCatsRes.data ?? [];
  const existingIdSet = new Set(existingRows.map((r) => r.id));
  const retainedExistingIds = new Set<string>();

  for (const cat of data.categories) {
    if (existingIdSet.has(cat.id)) {
      retainedExistingIds.add(cat.id);
    }
  }

  // 3. Gather per-category registration counts across all existing categories
  // (active count for quantity lower bound + total count for FK delete protection).
  const activeCountById = new Map<string, number>();
  const totalCountById = new Map<string, number>();

  for (const existing of existingRows) {
    const [activeRes, totalRes] = await Promise.all([
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", eventRow.id)
        .eq("ticket_category_id", existing.id)
        .neq("status", "cancelled"),
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", eventRow.id)
        .eq("ticket_category_id", existing.id),
    ]);

    if (activeRes.error || totalRes.error) {
      return {
        ok: false,
        code: "database_error",
        error:
          "Unable to verify registration history for ticket categories. Please retry.",
      };
    }

    activeCountById.set(existing.id, activeRes.count ?? 0);
    totalCountById.set(existing.id, totalRes.count ?? 0);
  }

  // 4. Validate active allocations vs `events.max_capacity` and category floors.
  const allocationCheck = validateTicketAllocation({
    maxCapacity: eventRow.max_capacity,
    nonCancelledEventRegistrations: eventRegRes.count ?? 0,
    categories: data.categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      quantity: cat.quantity,
      isActive: cat.isActive,
      activeRegistrations: activeCountById.get(cat.id) ?? 0,
    })),
  });

  if (!allocationCheck.valid) {
    return {
      ok: false,
      code: "capacity_exceeded",
      error:
        allocationCheck.errors[0] ??
        "Ticket capacity allocation exceeds event limits.",
    };
  }

  // 5. Partition omitted existing categories into delete (0 total registrations)
  // vs archive (`is_active = false`, >= 1 historical registration).
  const omittedIds = existingRows
    .map((r) => r.id)
    .filter((id) => !retainedExistingIds.has(id));
  const idsToArchive: string[] = [];
  const idsToDelete: string[] = [];

  for (const id of omittedIds) {
    if ((totalCountById.get(id) ?? 0) > 0) {
      idsToArchive.push(id);
    } else {
      idsToDelete.push(id);
    }
  }

  // Prevent name collisions with any preserved archived category names.
  const archivedNames = new Set(
    existingRows
      .filter((r) => idsToArchive.includes(r.id))
      .map((r) => r.name.trim().toLowerCase())
  );

  for (const cat of data.categories) {
    if (archivedNames.has(cat.name.trim().toLowerCase())) {
      return {
        ok: false,
        code: "duplicate_name",
        error: `Category name "${cat.name.trim()}" is already used by an archived category with historical registrations. Choose a distinct name.`,
      };
    }
  }

  // 6. Save event registration window & timezone (leaving status & registration_open intact).
  const { error: eventUpdateError } = await supabase
    .from("events")
    .update({
      timezone: data.timezone.trim(),
      registration_start_at: data.registrationStartAt,
      registration_end_at: data.registrationEndAt,
    })
    .eq("id", eventRow.id)
    .eq("organization_id", organizationId);

  if (eventUpdateError) {
    return {
      ok: false,
      code: "database_error",
      error:
        "Unable to save the event registration window. Your category changes were not applied yet.",
    };
  }

  // 7. Delete un-used omitted categories first so freed names do not conflict.
  if (idsToDelete.length > 0) {
    const { error: deleteUnusedError } = await supabase
      .from("ticket_categories")
      .delete()
      .eq("event_id", eventRow.id)
      .in("id", idsToDelete);

    if (deleteUnusedError) {
      return {
        ok: false,
        code: "partial_save_error",
        error:
          "Unable to delete unused ticket categories. Your edits are preserved in the workspace; please retry.",
      };
    }
  }

  // 8. Archive omitted categories that have historical registrations.
  for (let i = 0; i < idsToArchive.length; i += 1) {
    const archivedId = idsToArchive[i];
    if (!archivedId) continue;
    const { error: archiveError } = await supabase
      .from("ticket_categories")
      .update({
        is_active: false,
        sort_order: data.categories.length + i,
      })
      .eq("id", archivedId)
      .eq("event_id", eventRow.id);

    if (archiveError) {
      return {
        ok: false,
        code: "partial_save_error",
        error:
          "Failed while archiving a category with historical registrations. Please retry saving.",
      };
    }
  }

  // 9. Update retained owned categories and insert newly created categories.
  const idMap: Record<string, string> = {};

  for (let index = 0; index < data.categories.length; index += 1) {
    const cat = data.categories[index];
    if (!cat) continue;

    const payload = {
      name: cat.name.trim(),
      description: cat.description.trim() || null,
      quantity: cat.quantity,
      sort_order: index,
      is_active: cat.isActive,
      registration_start_at: cat.registrationStartAt,
      registration_end_at: cat.registrationEndAt,
    };

    if (existingIdSet.has(cat.id)) {
      const { data: updatedRow, error: updateCatError } = await supabase
        .from("ticket_categories")
        .update(payload)
        .eq("id", cat.id)
        .eq("event_id", eventRow.id)
        .select("id")
        .maybeSingle();

      if (updateCatError || !updatedRow) {
        return {
          ok: false,
          code:
            updateCatError?.code === "23505"
              ? "duplicate_name"
              : "database_error",
          error:
            updateCatError?.code === "23505"
              ? `Duplicate category name "${cat.name.trim()}". Category names must be unique per event.`
              : `Failed while saving category "${cat.name}". Your edits are preserved; please retry.`,
        };
      }
    } else {
      const { data: insertedRow, error: insertCatError } = await supabase
        .from("ticket_categories")
        .insert({
          event_id: eventRow.id,
          ...payload,
        })
        .select("id")
        .single();

      if (insertCatError || !insertedRow) {
        return {
          ok: false,
          code:
            insertCatError?.code === "23505"
              ? "duplicate_name"
              : "database_error",
          error:
            insertCatError?.code === "23505"
              ? `Duplicate category name "${cat.name.trim()}". Category names must be unique per event.`
              : `Failed while creating category "${cat.name}". Your edits are preserved; please retry.`,
        };
      }

      idMap[cat.id] = insertedRow.id;
    }
  }

  revalidatePath(`/dashboard/events/${eventRow.id}/tickets`);
  revalidatePath(`/dashboard/events/${eventRow.id}/edit`);
  revalidatePath(`/dashboard/events/${eventRow.id}/page-builder`);
  revalidatePath("/dashboard/events");

  return {
    ok: true,
    idMap,
    archivedCategoryIds: idsToArchive,
    archivedNotice:
      idsToArchive.length > 0
        ? `${idsToArchive.length} removed ticket category/categories have historical registrations and were archived (disabled) to preserve participant records.`
        : undefined,
    savedAt: new Date().toISOString(),
  };
}
