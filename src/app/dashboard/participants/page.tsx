import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { WorkspaceGuardState } from "@/components/auth/WorkspaceGuardState";
import { ParticipantsWorkspace } from "@/components/participants/ParticipantsWorkspace";
import {
  buildParticipantsHref,
  parseParticipantsSearchParams,
} from "@/lib/participants/filters";
import { getOrganizationParticipantsWorkspaceData } from "@/lib/participants/queries";
import ParticipantsLoading from "./loading";

export const instant = false;

interface ParticipantsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function OrganizationParticipantsContent({
  searchParams,
}: ParticipantsPageProps) {
  await connection();
  const rawParams = await searchParams;
  const parsed = parseParticipantsSearchParams(rawParams);

  const result = await getOrganizationParticipantsWorkspaceData(parsed);

  if (!result.ok) {
    if (result.kind === "unauthenticated") {
      redirect("/login");
    }
    if (result.kind === "missing_organization") {
      redirect("/onboarding/complete");
    }
    if (result.kind === "restricted") {
      return (
        <WorkspaceGuardState
          mode="restricted"
          accountEmail={result.accountEmail ?? ""}
          organizationName={result.organizationName}
          organizationStatus={result.organizationStatus ?? "inactive"}
        />
      );
    }

    const retryHref = buildParticipantsHref("/dashboard/participants", parsed);

    return (
      <PageContainer className="space-y-6">
        <PageHeading
          eyebrow="Participant Management"
          title="Participants & Registrations"
          description="Inspect attendee records, form responses, and ticket allocations across your organization."
        />
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="space-y-3">
              <div>
                <h2 className="font-display text-base font-semibold text-ink-900">
                  Unable to Load Participants
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  We encountered a temporary issue loading participant records from PostgreSQL. Please retry.
                </p>
              </div>
              <Button variant="secondary" size="sm" asChild>
                <Link href={retryHref}>Retry</Link>
              </Button>
            </div>
          </div>
        </Card>
      </PageContainer>
    );
  }

  if (parsed.hadInvalidPage || result.data.redirectPage !== undefined) {
    const validPage = result.data.redirectPage ?? 1;
    redirect(
      buildParticipantsHref("/dashboard/participants", {
        ...parsed,
        page: validPage,
      })
    );
  }

  return (
    <PageContainer className="space-y-6">
      <ParticipantsWorkspace data={result.data} initialQuery={parsed} />
    </PageContainer>
  );
}

export default function OrganizationParticipantsPage({
  searchParams,
}: ParticipantsPageProps) {
  return (
    <Suspense fallback={<ParticipantsLoading />}>
      <OrganizationParticipantsContent searchParams={searchParams} />
    </Suspense>
  );
}
