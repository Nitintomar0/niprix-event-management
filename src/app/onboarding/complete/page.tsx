import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPublicMediaUrl } from "@/lib/supabase/storage";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { OnboardingCompleteForm } from "@/components/auth/OnboardingCompleteForm";
import { WorkspaceGuardState } from "@/components/auth/WorkspaceGuardState";
import type {
  AuthenticatedOrganization,
  OrganizationStatus,
} from "@/types/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "Complete Organization Setup",
  description:
    "Finish configuring your NIPRIX Event Management organization branding and enter your workspace.",
};

async function OnboardingContent() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: orgRow, error: orgError } = await supabase
    .from("organizations")
    .select(
      "id, organization_name, email, phone, description, logo_path, status"
    )
    .eq("owner_user_id", user.id)
    .maybeSingle();

  const accountEmail = user.email ?? orgRow?.email ?? "Authenticated Account";

  // Enforce status restrictions on onboarding too so inactive/suspended
  // organizations cannot upload media or complete onboarding.
  if (orgRow && orgRow.status !== "active") {
    return (
      <WorkspaceGuardState
        mode="restricted"
        accountEmail={accountEmail}
        organizationName={orgRow.organization_name}
        organizationStatus={orgRow.status as Exclude<OrganizationStatus, "active">}
      />
    );
  }

  const organization: AuthenticatedOrganization | null = orgRow
    ? {
        id: orgRow.id,
        organizationName: orgRow.organization_name,
        email: orgRow.email,
        phone: orgRow.phone,
        description: orgRow.description,
        logoPath: orgRow.logo_path,
        logoUrl: getPublicMediaUrl(supabase, orgRow.logo_path),
        status: orgRow.status as OrganizationStatus,
      }
    : null;

  return (
    <AuthLayout variant="onboarding">
      <OnboardingCompleteForm
        organization={organization}
        accountEmail={accountEmail}
        initialLookupError={Boolean(orgError)}
      />
    </AuthLayout>
  );
}

function OnboardingFallback() {
  return (
    <AuthLayout variant="onboarding">
      <div className="space-y-4 py-8 text-center">
        <div className="mx-auto h-6 w-48 animate-pulse rounded-full bg-[#EFECE5]" />
        <div className="mx-auto h-9 w-72 animate-pulse rounded-lg bg-[#EFECE5]" />
        <div className="mx-auto h-28 w-full animate-pulse rounded-2xl bg-[#EFECE5]" />
      </div>
    </AuthLayout>
  );
}

export default function OnboardingCompletePage() {
  return (
    <Suspense fallback={<OnboardingFallback />}>
      <OnboardingContent />
    </Suspense>
  );
}
