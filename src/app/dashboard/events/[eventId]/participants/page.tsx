import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft } from "lucide-react";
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
import { getEventParticipantsWorkspaceData } from "@/lib/participants/queries";
import EventParticipantsLoading from "./loading";

export const instant = false;

interface EventParticipantsPageProps {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function EventParticipantsContent({
  params,
  searchParams,
}: EventParticipantsPageProps) {
  await connection();
  const { eventId } = await params;
  const rawParams = await searchParams;
  const parsed = parseParticipantsSearchParams(rawParams, {
    lockedEventId: eventId,
  });

  const result = await getEventParticipantsWorkspaceData(eventId, parsed);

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
    if (result.kind === "not_found") {
      notFound();
    }

    const basePath = `/dashboard/events/${eventId}/participants`;
    const retryHref = buildParticipantsHref(basePath, parsed, {
      lockedEventId: eventId,
    });

    return (
      <PageContainer className="space-y-6">
        <PageHeading
          eyebrow="Event Workspace"
          title="Event Participants & Analytics"
          description="Inspect ticket breakdown, participant records, and event lifecycle status."
          actions={
            <Button variant="outline" size="sm" asChild>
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
                  Unable to Load Event Participants
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  We encountered a temporary database issue loading registrations and ticket analytics for this event. Please retry.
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
      buildParticipantsHref(
        `/dashboard/events/${eventId}/participants`,
        {
          ...parsed,
          page: validPage,
        },
        { lockedEventId: eventId }
      )
    );
  }

  return (
    <PageContainer className="space-y-6">
      <ParticipantsWorkspace data={result.data} initialQuery={parsed} />
    </PageContainer>
  );
}

export default function EventParticipantsPage({
  params,
  searchParams,
}: EventParticipantsPageProps) {
  return (
    <Suspense fallback={<EventParticipantsLoading />}>
      <EventParticipantsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
