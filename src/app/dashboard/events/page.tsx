import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, Plus } from "lucide-react";
import {
  buildEventsDirectoryHref,
  parseEventsDirectorySearchParams,
} from "@/lib/events/directory-params";
import { getOrganizationEventsDirectory } from "@/lib/events/queries";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/common/PageHeading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WorkspaceGuardState } from "@/components/auth/WorkspaceGuardState";
import { EventsDirectoryClient } from "@/components/events/EventsDirectoryClient";

export const instant = false;

interface EventsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function EventsDirectorySkeleton() {
  return (
    <PageContainer className="space-y-6">
      <div className="h-16 w-2/3 animate-pulse rounded-lg bg-surface-muted" />
      <div className="h-11 w-full animate-pulse rounded-xl bg-surface-muted" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="h-72 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70"
          />
        ))}
      </div>
    </PageContainer>
  );
}

async function EventsDirectoryContent({ searchParams }: EventsPageProps) {
  await connection();
  const rawParams = await searchParams;
  const parsed = parseEventsDirectorySearchParams(rawParams);

  const result = await getOrganizationEventsDirectory({
    page: parsed.page,
    search: parsed.search,
    status: parsed.status,
    timeframe: parsed.timeframe,
  });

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

    const retryHref = buildEventsDirectoryHref({
      page: parsed.page,
      search: parsed.search,
      status: parsed.status,
      timeframe: parsed.timeframe,
    });

    return (
      <PageContainer className="space-y-6">
        <PageHeading
          eyebrow="Events Workspace"
          title="Events Directory"
          description="Create, configure, and manage events for your organization."
          actions={
            <Button variant="primary" size="sm" asChild>
              <Link href="/dashboard/events/new">
                <Plus className="h-3.5 w-3.5" />
                Create Event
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
                  Unable to Load Events
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  We encountered a temporary issue loading your organization events or registration counts. Please retry.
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

  if (parsed.hadInvalidPage || result.redirectPage !== undefined) {
    const validPage = result.redirectPage ?? 1;
    redirect(
      buildEventsDirectoryHref({
        page: validPage,
        search: parsed.search,
        status: parsed.status,
        timeframe: parsed.timeframe,
      })
    );
  }

  return (
    <PageContainer className="space-y-6">
      <PageHeading
        eyebrow={result.organizationName}
        title="Events Directory"
        description="Create draft events, configure schedules and venue logistics, manage capacity, and upload event branding."
        animateTitle
        actions={
          <Button variant="primary" size="sm" asChild>
            <Link href="/dashboard/events/new">
              <Plus className="h-3.5 w-3.5" />
              Create Event
            </Link>
          </Button>
        }
      />

      <EventsDirectoryClient
        events={result.events}
        organizationName={result.organizationName}
        stats={result.stats}
        filteredTotalCount={result.filteredTotalCount}
        currentPage={result.currentPage}
        totalPages={result.totalPages}
        pageSize={result.pageSize}
        initialSearch={parsed.search}
        initialStatus={parsed.status}
        initialTimeframe={parsed.timeframe}
      />
    </PageContainer>
  );
}

export default function EventsPage({ searchParams }: EventsPageProps) {
  return (
    <Suspense fallback={<EventsDirectorySkeleton />}>
      <EventsDirectoryContent searchParams={searchParams} />
    </Suspense>
  );
}
