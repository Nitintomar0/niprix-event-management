import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, RotateCcw } from "lucide-react";
import {
  buildEventsDirectoryHref,
  parseEventsDirectorySearchParams,
} from "@/lib/events/directory-params";
import { getOrganizationEventsDirectory } from "@/lib/events/queries";
import { PageContainer } from "@/components/layout/PageContainer";
import { Card } from "@/components/ui/card";
import { WorkspaceGuardState } from "@/components/auth/WorkspaceGuardState";
import { EventsDirectoryClient } from "@/components/events/EventsDirectoryClient";
import { EventsPageHeader } from "@/components/events/directory/EventsPageHeader";
import { EventsLoadingSkeleton } from "@/components/events/directory/EventsLoadingSkeleton";

export const instant = false;

interface EventsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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
      <div className="relative overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[300px] bg-[radial-gradient(ellipse_62%_75%_at_86%_-8%,rgba(247,234,208,0.62),rgba(245,242,234,0)_70%)]"
        />
        <PageContainer className="relative z-10 space-y-6 py-5 sm:py-6">
          <EventsPageHeader />
          <Card className="rounded-2xl border-[var(--overview-divider)] bg-[var(--overview-card-bg)] p-6 shadow-[0_1px_3px_rgba(36,32,25,0.04)]">
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="space-y-3">
                <div>
                  <h2 className="font-serif text-xl text-[#15181F]">
                    Unable to load events
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--overview-text-secondary)]">
                    We encountered a temporary issue loading your organization
                    events or registration counts. Please retry.
                  </p>
                </div>
                <Link
                  href={retryHref}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--overview-divider)] bg-[var(--overview-card-secondary)] px-4 text-xs font-semibold text-[#15181F] transition-colors hover:border-[#C9A66B]/60 hover:bg-[#F7EAD0]/70"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#9A7230]" />
                  <span>Retry</span>
                </Link>
              </div>
            </div>
          </Card>
        </PageContainer>
      </div>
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
    <div className="relative overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[320px] bg-[radial-gradient(ellipse_62%_75%_at_86%_-8%,rgba(247,234,208,0.65),rgba(245,242,234,0)_70%)]"
      />
      <PageContainer className="relative z-10 space-y-6 py-5 sm:py-6">
        <EventsPageHeader organizationName={result.organizationName} />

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
    </div>
  );
}

export default function EventsPage({ searchParams }: EventsPageProps) {
  return (
    <Suspense fallback={<EventsLoadingSkeleton />}>
      <EventsDirectoryContent searchParams={searchParams} />
    </Suspense>
  );
}
