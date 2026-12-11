import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { getOrganizationDefaults } from "@/lib/events/queries";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EventForm } from "@/components/events/EventForm";
import { WorkspaceGuardState } from "@/components/auth/WorkspaceGuardState";

export const instant = false;

function NewEventSkeleton() {
  return (
    <PageContainer className="space-y-6">
      <div className="h-16 w-2/3 animate-pulse rounded-lg bg-surface-muted" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="h-64 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-56 animate-pulse rounded-xl bg-surface-muted" />
        </div>
        <div className="space-y-6 lg:col-span-4">
          <div className="h-48 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-surface-muted" />
        </div>
      </div>
    </PageContainer>
  );
}

async function NewEventContent() {
  await connection();
  const orgResult = await getOrganizationDefaults();

  if (!orgResult.ok) {
    if (orgResult.kind === "unauthenticated") {
      redirect("/login");
    }
    if (orgResult.kind === "missing_organization") {
      redirect("/onboarding/complete");
    }
    if (orgResult.kind === "restricted") {
      return (
        <WorkspaceGuardState
          mode="restricted"
          accountEmail={orgResult.accountEmail ?? ""}
          organizationName={orgResult.organizationName}
          organizationStatus={orgResult.organizationStatus ?? "inactive"}
        />
      );
    }

    return (
      <PageContainer className="space-y-6">
        <PageHeading
          eyebrow="Events Workspace"
          title="Unable to Load Organization Details"
          description="We could not verify your organization profile before creating a draft event."
          actions={
            <Button variant="secondary" size="sm" asChild>
              <Link href="/dashboard/events">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Events
              </Link>
            </Button>
          }
        />
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="space-y-3">
              <div>
                <h2 className="font-display text-base font-semibold text-ink-900">
                  Temporary Database Connection Issue
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  We could not retrieve your organization defaults right now. Please retry loading this page.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary" size="sm" asChild>
                  <Link href="/dashboard/events/new">Retry</Link>
                </Button>
                <Button variant="secondary" size="sm" asChild>
                  <Link href="/dashboard/events">Back to Events</Link>
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-6">
      <PageHeading
        eyebrow={orgResult.defaults.organizationName}
        title="Create Draft Event"
        description="Configure core details, schedule, venue or online format, capacity, and optional media. New events start as private drafts until you publish in a later phase."
        animateTitle
        actions={
          <Button variant="secondary" size="sm" asChild>
            <Link href="/dashboard/events">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Events
            </Link>
          </Button>
        }
      />

      <EventForm
        mode="create"
        organizationDefaults={orgResult.defaults}
      />
    </PageContainer>
  );
}

export default function NewEventPage() {
  return (
    <Suspense fallback={<NewEventSkeleton />}>
      <NewEventContent />
    </Suspense>
  );
}
