"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  organizationSettingsSchema,
  type OrganizationSettingsFormValues,
} from "@/lib/auth/validation";

export type UpdateOrganizationSettingsResult =
  | {
      ok: true;
      updatedAt: string;
      organization: {
        organizationName: string;
        email: string;
        phone: string;
        description: string;
      };
    }
  | {
      ok: false;
      code:
        | "validation_error"
        | "unauthenticated"
        | "missing_organization"
        | "organization_restricted"
        | "database_error";
      error: string;
      fieldErrors?: Partial<
        Record<keyof OrganizationSettingsFormValues, string>
      >;
    };

export async function updateOrganizationSettingsAction(
  rawInput: OrganizationSettingsFormValues
): Promise<UpdateOrganizationSettingsResult> {
  const parsed = organizationSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Partial<
      Record<keyof OrganizationSettingsFormValues, string>
    > = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (
        key === "organizationName" ||
        key === "email" ||
        key === "phone" ||
        key === "description"
      ) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      code: "validation_error",
      error:
        parsed.error.issues[0]?.message ??
        "Please review your organization profile fields.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      code: "unauthenticated",
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { data: orgRow, error: orgError } = await supabase
    .from("organizations")
    .select("id, owner_user_id, status")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (orgError) {
    return {
      ok: false,
      code: "database_error",
      error: "Unable to verify your organization account right now. Please retry.",
    };
  }

  if (!orgRow) {
    return {
      ok: false,
      code: "missing_organization",
      error: "Complete organization setup before updating settings.",
    };
  }

  if (orgRow.status !== "active") {
    return {
      ok: false,
      code: "organization_restricted",
      error: `Your organization account is currently ${orgRow.status}. Profile updates are restricted.`,
    };
  }

  // Strictly update column-granted organization profile fields; never alter
  // `status`, `owner_user_id`, or `id`.
  const { data: updated, error: updateError } = await supabase
    .from("organizations")
    .update({
      organization_name: parsed.data.organizationName,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone,
      description: parsed.data.description,
    })
    .eq("id", orgRow.id)
    .eq("owner_user_id", user.id)
    .select("organization_name, email, phone, description, updated_at")
    .maybeSingle();

  if (updateError || !updated) {
    return {
      ok: false,
      code: "database_error",
      error:
        "Unable to save your organization settings right now. Please try again.",
    };
  }

  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/participants");

  return {
    ok: true,
    updatedAt: updated.updated_at,
    organization: {
      organizationName: updated.organization_name,
      email: updated.email,
      phone: updated.phone ?? parsed.data.phone,
      description: updated.description ?? parsed.data.description,
    },
  };
}
