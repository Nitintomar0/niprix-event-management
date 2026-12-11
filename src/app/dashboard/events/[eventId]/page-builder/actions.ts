"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  isValidEventMediaPathForOwner,
  removeStorageMediaObjects,
} from "@/lib/supabase/storage";
import {
  UUID_REGEX,
  extractMediaPathsFromPageData,
  normalizeBuilderSection,
  normalizeBuilderTheme,
  saveLandingPageSchema,
  type SaveLandingPagePayload,
} from "@/lib/page-builder/validation";
import type { BuilderSection } from "@/types/page-builder";

export type SaveLandingPageResult =
  | {
      ok: true;
      idMap: Record<string, string>;
      savedAt: string;
      cleanupWarning?: string;
      failedCleanupPaths?: string[];
    }
  | {
      ok: false;
      code:
        | "validation_error"
        | "unauthenticated"
        | "missing_organization"
        | "organization_restricted"
        | "not_found"
        | "invalid_media_path"
        | "database_error"
        | "partial_section_delete_error";
      error: string;
      fieldErrors?: Record<string, string>;
    };

export type CleanupPageMediaResult =
  | { ok: true }
  | { ok: false; error: string };

interface ActiveOrgAuthContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  organizationId: string;
}

async function requireActiveOrganizationContext(): Promise<
  | { ok: true; ctx: ActiveOrgAuthContext }
  | {
      ok: false;
      code: "unauthenticated" | "missing_organization" | "organization_restricted" | "database_error";
      error: string;
    }
> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      code: "unauthenticated",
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
      ok: false,
      code: "database_error",
      error: "Unable to verify your organization workspace. Please retry.",
    };
  }

  if (!orgRow) {
    return {
      ok: false,
      code: "missing_organization",
      error: "Complete organization setup before editing landing pages.",
    };
  }

  if (orgRow.status !== "active") {
    return {
      ok: false,
      code: "organization_restricted",
      error: `Your organization account is currently ${orgRow.status}. Changes are disabled.`,
    };
  }

  return {
    ok: true,
    ctx: {
      supabase,
      userId: user.id,
      organizationId: orgRow.id,
    },
  };
}

function formatZodIssues(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const pathKey = issue.path.join(".") || "form";
    if (!fieldErrors[pathKey]) {
      fieldErrors[pathKey] = issue.message;
    }
  }
  return fieldErrors;
}

/**
 * Safely persists the event landing page configuration (`event_pages`) and
 * ordered sections (`event_sections`) for an active organization's event.
 * Updates retained owned sections and inserts new sections before removing
 * deleted sections, and only removes unreferenced old media after DB commit.
 */
export async function saveLandingPageAction(
  input: SaveLandingPagePayload
): Promise<SaveLandingPageResult> {
  const parsed = saveLandingPageSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = formatZodIssues(parsed.error);
    const firstMessage =
      parsed.error.issues[0]?.message ??
      "Please review the highlighted fields before saving.";
    return {
      ok: false,
      code: "validation_error",
      error: firstMessage,
      fieldErrors,
    };
  }

  const data = parsed.data;
  const authResult = await requireActiveOrganizationContext();
  if (!authResult.ok) {
    return authResult;
  }

  const { supabase, organizationId } = authResult.ctx;

  // Verify the event belongs to the authenticated active organization.
  const { data: eventRow, error: eventLookupError } = await supabase
    .from("events")
    .select("id, banner_path, logo_path")
    .eq("id", data.eventId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (eventLookupError) {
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

  // Verify the page belongs to the verified event.
  const { data: pageRow, error: pageLookupError } = await supabase
    .from("event_pages")
    .select("id, event_id, theme")
    .eq("id", data.pageId)
    .eq("event_id", eventRow.id)
    .maybeSingle();

  if (pageLookupError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to verify landing page record right now. Please retry.",
    };
  }

  if (!pageRow) {
    return {
      ok: false,
      code: "not_found",
      error: "Landing page record not found for this event.",
    };
  }

  // Verify every submitted media path strictly belongs to org + event.
  const submittedSections = data.sections as BuilderSection[];
  const submittedMediaPaths = extractMediaPathsFromPageData(
    data.theme,
    submittedSections
  );

  for (const path of submittedMediaPaths) {
    if (!isValidEventMediaPathForOwner(path, organizationId, eventRow.id)) {
      return {
        ok: false,
        code: "invalid_media_path",
        error:
          "One or more media paths do not belong to this event folder. Save rejected.",
      };
    }
  }

  // Snapshot existing sections belonging to this page before modifying anything.
  const { data: existingSectionRows, error: existingSectionsError } =
    await supabase
      .from("event_sections")
      .select("id, section_type, title, sort_order, is_visible, content")
      .eq("event_page_id", pageRow.id);

  if (existingSectionsError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to load existing page sections before saving. Please retry.",
    };
  }

  const previousSections = (existingSectionRows ?? [])
    .map((row) => normalizeBuilderSection(row))
    .filter((item): item is BuilderSection => item !== null);
  const previousPageMediaPaths = extractMediaPathsFromPageData(
    normalizeBuilderTheme(pageRow.theme),
    previousSections
  );

  // 1. Update event_pages first.
  const { error: updatePageError } = await supabase
    .from("event_pages")
    .update({
      template_key: data.templateKey,
      heading: data.heading.trim(),
      description: data.description.trim() || null,
      highlights: data.highlights,
      theme: data.theme,
    })
    .eq("id", pageRow.id)
    .eq("event_id", eventRow.id);

  if (updatePageError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to save page settings right now. Your edits remain intact.",
    };
  }

  // 2. Persist retained sections (strictly scoped by existing page ownership)
  // and insert newly created sections with fresh server-generated UUIDs.
  const existingIds = new Set((existingSectionRows ?? []).map((row) => row.id));
  const retainedDbIds = new Set<string>();
  const idMap: Record<string, string> = {};

  for (let index = 0; index < submittedSections.length; index += 1) {
    const section = submittedSections[index];
    if (!section) continue;

    if (existingIds.has(section.id)) {
      const { data: updatedSection, error: sectionUpdateError } = await supabase
        .from("event_sections")
        .update({
          section_type: section.sectionType,
          title: section.title.trim(),
          sort_order: index,
          is_visible: section.isVisible,
          content: section.content,
        })
        .eq("id", section.id)
        .eq("event_page_id", pageRow.id)
        .select("id")
        .maybeSingle();

      if (sectionUpdateError || !updatedSection) {
        return {
          ok: false,
          code: "database_error",
          error: `Failed while saving the "${section.title}" section. Your changes are still preserved in the editor so you can retry.`,
        };
      }

      retainedDbIds.add(updatedSection.id);
    } else {
      const { data: insertedSection, error: sectionInsertError } = await supabase
        .from("event_sections")
        .insert({
          event_page_id: pageRow.id,
          section_type: section.sectionType,
          title: section.title.trim(),
          sort_order: index,
          is_visible: section.isVisible,
          content: section.content,
        })
        .select("id")
        .single();

      if (sectionInsertError || !insertedSection) {
        return {
          ok: false,
          code: "database_error",
          error: `Failed while saving the new "${section.title}" section. Please retry saving.`,
        };
      }

      idMap[section.id] = insertedSection.id;
      retainedDbIds.add(insertedSection.id);
    }
  }

  // 3. Delete removed sections ONLY after retained/new sections persisted cleanly.
  const idsToDelete = Array.from(existingIds).filter(
    (existingId) => !retainedDbIds.has(existingId)
  );

  if (idsToDelete.length > 0) {
    const { error: deleteSectionsError } = await supabase
      .from("event_sections")
      .delete()
      .eq("event_page_id", pageRow.id)
      .in("id", idsToDelete);

    if (deleteSectionsError) {
      return {
        ok: false,
        code: "partial_section_delete_error",
        error:
          "Retained sections were saved, but removing deleted sections failed. Refresh or retry saving to sync section deletions.",
      };
    }
  }

  // 4. Determine old page media paths no longer referenced anywhere on the event.
  const currentPathSet = new Set(submittedMediaPaths);
  const unreferencedOldPaths = previousPageMediaPaths.filter(
    (path) =>
      !currentPathSet.has(path) &&
      path !== eventRow.banner_path &&
      path !== eventRow.logo_path
  );

  revalidatePath(`/dashboard/events/${eventRow.id}/page-builder`);
  revalidatePath(`/dashboard/events/${eventRow.id}/edit`);

  if (unreferencedOldPaths.length > 0) {
    const cleanupRes = await removeStorageMediaObjects(
      supabase,
      eventRow.id,
      unreferencedOldPaths
    );

    if (!cleanupRes.ok) {
      return {
        ok: true,
        idMap,
        savedAt: new Date().toISOString(),
        cleanupWarning:
          "Your landing page was saved, but one or more replaced images could not be deleted from Storage.",
        failedCleanupPaths: unreferencedOldPaths,
      };
    }
  }

  return {
    ok: true,
    idMap,
    savedAt: new Date().toISOString(),
  };
}

/**
 * Removes candidate Storage paths ONLY after verifying on the server that none
 * of them are currently referenced by the event, its landing page, or its sections.
 */
export async function cleanupPageMediaAction(input: {
  eventId: string;
  candidatePaths: string[];
}): Promise<CleanupPageMediaResult> {
  if (!UUID_REGEX.test(input.eventId)) {
    return { ok: false, error: "Invalid event identifier." };
  }

  const parsedPaths = z
    .array(z.string().trim().min(1).max(500))
    .max(50)
    .safeParse(input.candidatePaths);

  if (!parsedPaths.success) {
    return { ok: false, error: "Invalid media cleanup paths." };
  }

  if (parsedPaths.data.length === 0) {
    return { ok: true };
  }

  const authResult = await requireActiveOrganizationContext();
  if (!authResult.ok) {
    return { ok: false, error: authResult.error };
  }

  const { supabase, organizationId } = authResult.ctx;

  const { data: eventRow, error: eventError } = await supabase
    .from("events")
    .select("id, banner_path, logo_path")
    .eq("id", input.eventId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (eventError || !eventRow) {
    return {
      ok: false,
      error: "Event not found for your active organization.",
    };
  }

  for (const path of parsedPaths.data) {
    if (!isValidEventMediaPathForOwner(path, organizationId, eventRow.id)) {
      return {
        ok: false,
        error: "Cleanup denied because one or more paths do not belong to this event.",
      };
    }
  }

  // Check current live references in DB so active images can never be deleted.
  const activeReferences = new Set<string>();
  if (eventRow.banner_path) activeReferences.add(eventRow.banner_path);
  if (eventRow.logo_path) activeReferences.add(eventRow.logo_path);

  const { data: pageRow, error: pageError } = await supabase
    .from("event_pages")
    .select("id, theme")
    .eq("event_id", eventRow.id)
    .maybeSingle();

  if (pageError) {
    return { ok: false, error: "Unable to verify current page media references." };
  }

  if (pageRow) {
    const { data: sectionRows, error: sectionError } = await supabase
      .from("event_sections")
      .select("id, section_type, title, sort_order, is_visible, content")
      .eq("event_page_id", pageRow.id);

    if (sectionError) {
      return {
        ok: false,
        error: "Unable to verify current section media references.",
      };
    }

    const sections = (sectionRows ?? [])
      .map((row) => normalizeBuilderSection(row))
      .filter((item): item is BuilderSection => item !== null);
    const pagePaths = extractMediaPathsFromPageData(
      normalizeBuilderTheme(pageRow.theme),
      sections
    );
    for (const p of pagePaths) {
      activeReferences.add(p);
    }
  }

  const safeToRemove = Array.from(
    new Set(parsedPaths.data.filter((path) => !activeReferences.has(path)))
  );

  if (safeToRemove.length === 0) {
    return { ok: true };
  }

  const cleanupRes = await removeStorageMediaObjects(
    supabase,
    eventRow.id,
    safeToRemove
  );
  if (!cleanupRes.ok) {
    return {
      ok: false,
      error: cleanupRes.error ?? "Unable to remove unused media files from Storage.",
    };
  }

  return { ok: true };
}
