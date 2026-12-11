"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isMissingRelationOrFunctionError } from "@/lib/supabase/schema-compat";

const uuidSchema = z.string().uuid("Invalid identifier.");

export type AdminMutationResult =
  | { ok: true }
  | { ok: false; code: string; error: string };

const updateOrgStatusSchema = z.object({
  organizationId: uuidSchema,
  status: z.enum(["active", "inactive", "suspended"]),
  reason: z
    .string()
    .trim()
    .min(3, "Provide an administrative reason (3–500 characters).")
    .max(500, "Reason must be 500 characters or fewer."),
});

export async function adminUpdateOrganizationStatusAction(input: {
  organizationId: string;
  status: "active" | "inactive" | "suspended";
  reason: string;
}): Promise<AdminMutationResult> {
  const parsed = updateOrgStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation_error",
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const supabase = await createClient();
  const { data: rpcRaw, error: rpcError } = await supabase.rpc(
    "admin_set_organization_status",
    {
      p_organization_id: parsed.data.organizationId,
      p_new_status: parsed.data.status,
      p_reason: parsed.data.reason.trim(),
    }
  );

  if (rpcError) {
    if (isMissingRelationOrFunctionError(rpcError)) {
      return {
        ok: false,
        code: "migration_required",
        error: "Apply migration 20261211000900 in Supabase first.",
      };
    }
    return {
      ok: false,
      code: "database_error",
      error: "Unable to update organization status right now.",
    };
  }

  const res = (rpcRaw ?? null) as {
    ok?: boolean;
    code?: string;
    error?: string;
  } | null;

  if (!res?.ok) {
    return {
      ok: false,
      code: res?.code ?? "forbidden",
      error: res?.error ?? "Permission denied.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/organizations");
  revalidatePath(`/admin/organizations/${parsed.data.organizationId}`);
  revalidatePath("/admin/audit-logs");
  revalidatePath("/dashboard");
  return { ok: true };
}

const moderateEventSchema = z.object({
  eventId: uuidSchema,
  action: z.enum(["take_down", "restore"]),
  reason: z
    .string()
    .trim()
    .min(3, "Provide a moderation reason (3–500 characters).")
    .max(500, "Reason must be 500 characters or fewer."),
});

export async function adminModerateEventAction(input: {
  eventId: string;
  action: "take_down" | "restore";
  reason: string;
}): Promise<AdminMutationResult> {
  const parsed = moderateEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation_error",
      error: parsed.error.issues[0]?.message ?? "Invalid moderation request.",
    };
  }

  const supabase = await createClient();
  const { data: rpcRaw, error: rpcError } = await supabase.rpc(
    "admin_moderate_event",
    {
      p_event_id: parsed.data.eventId,
      p_action: parsed.data.action,
      p_reason: parsed.data.reason.trim(),
    }
  );

  if (rpcError) {
    if (isMissingRelationOrFunctionError(rpcError)) {
      return {
        ok: false,
        code: "migration_required",
        error: "Apply migration 20261211000900 in Supabase first.",
      };
    }
    return {
      ok: false,
      code: "database_error",
      error: "Unable to update event moderation status right now.",
    };
  }

  const res = (rpcRaw ?? null) as {
    ok?: boolean;
    code?: string;
    error?: string;
  } | null;

  if (!res?.ok) {
    return {
      ok: false,
      code: res?.code ?? "forbidden",
      error: res?.error ?? "Permission denied.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/events");
  revalidatePath("/admin/reports");
  revalidatePath("/admin/audit-logs");
  return { ok: true };
}

const reviewReportSchema = z.object({
  reportId: uuidSchema,
  status: z.enum(["reviewed", "resolved", "dismissed"]),
  notes: z.string().trim().max(500).optional(),
  takeDownEvent: z.boolean().default(false),
});

export async function adminReviewReportAction(input: {
  reportId: string;
  status: "reviewed" | "resolved" | "dismissed";
  notes?: string;
  takeDownEvent?: boolean;
}): Promise<AdminMutationResult> {
  const parsed = reviewReportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "validation_error",
      error: parsed.error.issues[0]?.message ?? "Invalid report review payload.",
    };
  }

  const supabase = await createClient();
  const { data: rpcRaw, error: rpcError } = await supabase.rpc(
    "admin_review_event_report",
    {
      p_report_id: parsed.data.reportId,
      p_status: parsed.data.status,
      p_notes: parsed.data.notes?.trim() || null,
      p_take_down_event: parsed.data.takeDownEvent,
    }
  );

  if (rpcError) {
    if (isMissingRelationOrFunctionError(rpcError)) {
      return {
        ok: false,
        code: "migration_required",
        error: "Apply migration 20261211000900 in Supabase first.",
      };
    }
    return {
      ok: false,
      code: "database_error",
      error: "Unable to record report review right now.",
    };
  }

  const res = (rpcRaw ?? null) as {
    ok?: boolean;
    code?: string;
    error?: string;
  } | null;

  if (!res?.ok) {
    return {
      ok: false,
      code: res?.code ?? "forbidden",
      error: res?.error ?? "Permission denied.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/reports");
  revalidatePath("/admin/events");
  revalidatePath("/admin/audit-logs");
  return { ok: true };
}

export async function adminLogoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
