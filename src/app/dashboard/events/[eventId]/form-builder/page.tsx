import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { getEventRegistrationFormBuilderData } from "@/lib/registration-form/queries";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WorkspaceGuardState } from "@/components/auth/WorkspaceGuardState";
import { RegistrationFormBuilder } from "@/components/registration-form/RegistrationFormBuilder";
import FormBuilderLoading from "@/app/dashboard/events/[eventId]/form-builder/loading";

export const instant = false;

interface EventFormBuilderPageProps {
  params: Promise<{ eventId: string }>;
}

async function EventFormBuilderContent({ params }: EventFormBuilderPageProps) {
  await connection();
  const { eventId } = await params;

  const result = await getEventRegistrationFormBuilderData(eventId);

  if (!result.ok) {
    if (result.kind === "unauthenticated") {
      redirect("/login");
    }
    if (result.kind === "missing_organization") {
      redirect("/onboarding/complete");
    }
    if (result.kind === "not_found") {
      notFound();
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

    return (
      <PageContainer className="space-y-6">
        <PageHeading
          eyebrow="Registration Form Builder"
          title="Unable to Load Registration Form"
          description="We could not initialize or load the registration form configuration for this event."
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
                  Please retry loading the registration form builder or return
                  to your events directory.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary" size="sm" asChild>
                  <Link href={`/dashboard/events/${eventId}/form-builder`}>
                    Retry
                  </Link>
                </Button>
                <Button variant="secondary" size="sm" asChild>
                  <Link href="/dashboard/events">Return to Events</Link>
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </PageContainer>
    );
  }

  return (
    <RegistrationFormBuilder event={result.event} initialForm={result.form} />
  );
}

export default function EventFormBuilderPage({
  params,
}: EventFormBuilderPageProps) {
  return (
    <Suspense fallback={<FormBuilderLoading />}>
      <EventFormBuilderContent params={params} />
    </Suspense>
  );
}
