import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowLeft,
  AlertTriangle,
  ClipboardList,
  ExternalLink,
  LayoutTemplate,
  Rocket,
  Ticket,
  Users,
} from "lucide-react";
import { getOrganizationEventForEdit } from "@/lib/events/queries";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EventForm } from "@/components/events/EventForm";
import { EventStatusBadge } from "@/components/dashboard/EventStatusBadge";
import { WorkspaceGuardState } from "@/components/auth/WorkspaceGuardState";

export const instant = false;

interface EditEventPageProps {
  params: Promise<{ eventId: string }>;
}

function EditEventSkeleton() {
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

async function EditEventContent({ params }: EditEventPageProps) {
  await connection();
  const { eventId } = await params;

  const result = await getOrganizationEventForEdit(eventId);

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
          eyebrow="Events Workspace"
          title="Unable to Load Event"
          description="We could not retrieve this event from your workspace right now."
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
                  Please refresh this page or return to the events directory to try again.
                </p>
              </div>
              <Button variant="secondary" size="sm" asChild>
                <Link href="/dashboard/events">Return to Events</Link>
              </Button>
            </div>
          </div>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-6">
      <PageHeading
        eyebrow="Edit Event"
        title={result.event.name}
        description="Update schedule, venue details, organizer contacts, capacity, and media. The event slug stays fixed so public links remain stable."
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <EventStatusBadge status={result.event.status} />
            <Badge
              variant={result.event.registrationOpen ? "blue" : "muted"}
              className="text-[11px]"
            >
              {result.event.registrationOpen ? "Reg Open" : "Reg Closed"}
            </Badge>
            <Badge variant="outline" className="font-mono text-[11px]">
              /event/{result.event.slug}
            </Badge>
            {result.event.status === "published" && (
              <Link
                href={`/event/${result.event.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-cobalt-700 hover:text-cobalt-800 underline underline-offset-2"
              >
                Open Public Page
                <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm" asChild>
              <Link href={`/dashboard/events/${result.event.id}/page-builder`}>
                <LayoutTemplate className="h-3.5 w-3.5" />
                Build Landing Page
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/events/${result.event.id}/form-builder`}>
                <ClipboardList className="h-3.5 w-3.5" />
                Registration Form
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/events/${result.event.id}/tickets`}>
                <Ticket className="h-3.5 w-3.5" />
                Tickets &amp; Capacity
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/events/${result.event.id}/publish`}>
                <Rocket className="h-3.5 w-3.5" />
                Publish
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/dashboard/events/${result.event.id}/participants`}>
                <Users className="h-3.5 w-3.5" />
                Participants
              </Link>
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <Link href="/dashboard/events">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Events
              </Link>
            </Button>
          </div>
        }
      />

      <EventForm mode="edit" initialEvent={result.event} />
    </PageContainer>
  );
}

export default function EditEventPage({ params }: EditEventPageProps) {
  return (
    <Suspense fallback={<EditEventSkeleton />}>
      <EditEventContent params={params} />
    </Suspense>
  );
}
