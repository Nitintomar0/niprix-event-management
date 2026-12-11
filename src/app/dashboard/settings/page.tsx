import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getPublicMediaUrl } from "@/lib/supabase/storage";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { WorkspaceGuardState } from "@/components/auth/WorkspaceGuardState";
import { OrganizationSettingsForm } from "@/components/settings/OrganizationSettingsForm";
import type {
  AuthenticatedOrganization,
  OrganizationStatus,
} from "@/types/auth";
import SettingsLoading from "./loading";

export const instant = false;

async function LiveOrganizationSettings() {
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

  if (orgError) {
    return (
      <PageContainer className="space-y-6">
        <PageHeading
          eyebrow="Workspace Configuration"
          title="Organization Settings"
          description="Manage your authenticated organization identity, contact channels, and branding."
        />
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="space-y-3">
              <div>
                <h2 className="font-display text-base font-semibold text-ink-900">
                  Unable to Load Organization Profile
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  We encountered a temporary database issue reading your organization details. Please retry.
                </p>
              </div>
              <Button variant="secondary" size="sm" asChild>
                <Link href="/dashboard/settings">Retry</Link>
              </Button>
            </div>
          </div>
        </Card>
      </PageContainer>
    );
  }

  if (!orgRow) {
    redirect("/onboarding/complete");
  }

  const status = orgRow.status as OrganizationStatus;
  if (status !== "active") {
    return (
      <WorkspaceGuardState
        mode="restricted"
        accountEmail={user.email ?? orgRow.email}
        organizationName={orgRow.organization_name}
        organizationStatus={status}
      />
    );
  }

  const organization: AuthenticatedOrganization = {
    id: orgRow.id,
    organizationName: orgRow.organization_name,
    email: orgRow.email,
    phone: orgRow.phone,
    description: orgRow.description,
    logoPath: orgRow.logo_path,
    logoUrl: getPublicMediaUrl(supabase, orgRow.logo_path),
    status,
  };

  return (
    <PageContainer className="space-y-6">
      <PageHeading
        animateTitle
        eyebrow={organization.organizationName}
        title="Organization Settings"
        description="Update your organization profile, public organizer contact details, and branding logo."
      />

      <OrganizationSettingsForm
        organization={organization}
        accountEmail={user.email ?? orgRow.email}
      />
    </PageContainer>
  );
}

export default function SettingsWorkspacePage() {
  return (
    <Suspense fallback={<SettingsLoading />}>
      <LiveOrganizationSettings />
    </Suspense>
  );
}
