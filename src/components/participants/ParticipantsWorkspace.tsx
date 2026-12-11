"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/common/PageHeading";
import { getParticipantDetailAction } from "@/app/dashboard/events/[eventId]/participants/actions";
import { buildParticipantsHref } from "@/lib/participants/filters";
import {
  EventParticipantAnalyticsSection,
  OrganizationParticipantStats,
} from "@/components/participants/ParticipantStats";
import { ParticipantFilters } from "@/components/participants/ParticipantFilters";
import { ParticipantsExportButton } from "@/components/participants/ParticipantsExportButton";
import { ParticipantsTable } from "@/components/participants/ParticipantsTable";
import { ParticipantDetailDialog } from "@/components/participants/ParticipantDetailDialog";
import { EventManagementQuickActions } from "@/components/participants/EventManagementQuickActions";
import type {
  ParsedParticipantQueryParams,
  ParticipantDetailRecord,
  ParticipantSortOption,
  ParticipantStatusFilter,
  ParticipantsWorkspacePayload,
} from "@/types/participants";

interface ParticipantsWorkspaceProps {
  data: ParticipantsWorkspacePayload;
  initialQuery: ParsedParticipantQueryParams;
}

export function ParticipantsWorkspace({
  data,
  initialQuery,
}: ParticipantsWorkspaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [searchDraft, setSearchDraft] = useState<string | null>(null);
  const searchInput = searchDraft ?? initialQuery.search;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailRecord, setDetailRecord] =
    useState<ParticipantDetailRecord | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const lockedEventId =
    data.scope === "event" && data.eventHeader ? data.eventHeader.id : undefined;

  const basePath = lockedEventId
    ? `/dashboard/events/${lockedEventId}/participants`
    : "/dashboard/participants";

  const hasActiveFilters = Boolean(
    initialQuery.search ||
      (data.scope === "organization" && initialQuery.eventId !== "all") ||
      initialQuery.ticketCategoryId !== "all" ||
      initialQuery.status !== "all" ||
      initialQuery.startDate ||
      initialQuery.endDate ||
      initialQuery.sort !== "newest"
  );

  const navigateWithParams = (
    patch: Partial<{
      search: string;
      eventId: string;
      ticketCategoryId: string;
      status: ParticipantStatusFilter;
      startDate: string;
      endDate: string;
      sort: ParticipantSortOption;
      page: number;
    }>
  ) => {
    const nextHref = buildParticipantsHref(
      basePath,
      {
        search: patch.search ?? searchInput,
        eventId: patch.eventId ?? initialQuery.eventId,
        ticketCategoryId:
          patch.ticketCategoryId ?? initialQuery.ticketCategoryId,
        status: patch.status ?? initialQuery.status,
        startDate: patch.startDate ?? initialQuery.startDate,
        endDate: patch.endDate ?? initialQuery.endDate,
        sort: patch.sort ?? initialQuery.sort,
        page: patch.page ?? 1,
      },
      { lockedEventId }
    );

    startTransition(() => {
      router.push(nextHref, { scroll: false });
    });
  };

  const handleSearchChange = (value: string) => {
    setSearchDraft(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearchDraft(null);
      navigateWithParams({ search: value, page: 1 });
    }, 300);
  };

  const handleResetFilters = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSearchDraft(null);
    startTransition(() => {
      router.push(basePath, { scroll: false });
    });
  };

  const loadParticipantDetail = async (registrationId: string) => {
    setSelectedId(registrationId);
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailError(null);
    setDetailRecord(null);

    const res = await getParticipantDetailAction({
      registrationId,
      scopedEventId: lockedEventId,
    });

    if (!res.ok) {
      setDetailError(res.error);
      setDetailLoading(false);
      return;
    }

    setDetailRecord(res.participant);
    setDetailLoading(false);
  };

  const unfilteredTotalCount =
    data.scope === "organization"
      ? (data.orgSummary?.totalRegistrations ?? 0)
      : (data.eventAnalytics?.totalRegistrations ?? 0);

  return (
    <div className="space-y-6">
      {data.scope === "organization" ? (
        <PageHeading
          eyebrow="Participant Management"
          title="Participants & Registrations"
          description={`Inspect confirmed, pending, waitlisted, and cancelled attendee records across ${data.organizationName}.`}
          actions={
            <ParticipantsExportButton
              scope="organization"
              filters={{
                search: initialQuery.search,
                eventId: initialQuery.eventId,
                ticketCategoryId: initialQuery.ticketCategoryId,
                status: initialQuery.status,
                startDate: initialQuery.startDate,
                endDate: initialQuery.endDate,
                sort: initialQuery.sort,
              }}
              filteredTotalCount={data.filteredTotalCount}
            />
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/dashboard/events">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  All Events
                </Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/dashboard/participants">
                  <Users className="h-3.5 w-3.5" />
                  All Org Participants
                </Link>
              </Button>
            </div>

            <ParticipantsExportButton
              scope="event"
              lockedEventId={lockedEventId}
              filters={{
                search: initialQuery.search,
                eventId: lockedEventId ?? "all",
                ticketCategoryId: initialQuery.ticketCategoryId,
                status: initialQuery.status,
                startDate: initialQuery.startDate,
                endDate: initialQuery.endDate,
                sort: initialQuery.sort,
              }}
              filteredTotalCount={data.filteredTotalCount}
            />
          </div>

          {data.eventHeader && (
            <EventManagementQuickActions event={data.eventHeader} />
          )}
        </div>
      )}

      {data.scope === "organization" && data.orgSummary && (
        <OrganizationParticipantStats summary={data.orgSummary} />
      )}

      {data.scope === "event" && data.eventAnalytics && (
        <EventParticipantAnalyticsSection analytics={data.eventAnalytics} />
      )}

      <ParticipantFilters
        scope={data.scope}
        timezoneContext={data.timezoneContext}
        searchValue={searchInput}
        eventId={initialQuery.eventId}
        ticketCategoryId={initialQuery.ticketCategoryId}
        status={initialQuery.status}
        startDate={initialQuery.startDate}
        endDate={initialQuery.endDate}
        sort={initialQuery.sort}
        eventOptions={data.eventOptions}
        ticketOptions={data.ticketOptions}
        hasActiveFilters={hasActiveFilters}
        onSearchChange={handleSearchChange}
        onFilterChange={(patch) => navigateWithParams({ ...patch, page: 1 })}
        onResetFilters={handleResetFilters}
      />

      <ParticipantsTable
        scope={data.scope}
        lockedEventId={lockedEventId}
        basePath={basePath}
        participants={data.participants}
        filteredTotalCount={data.filteredTotalCount}
        unfilteredTotalCount={unfilteredTotalCount}
        hasAnyEvents={data.eventOptions.length > 1}
        hasActiveFilters={hasActiveFilters}
        currentPage={data.currentPage}
        totalPages={data.totalPages}
        isPending={isPending}
        queryState={{
          search: initialQuery.search,
          eventId: initialQuery.eventId,
          ticketCategoryId: initialQuery.ticketCategoryId,
          status: initialQuery.status,
          startDate: initialQuery.startDate,
          endDate: initialQuery.endDate,
          sort: initialQuery.sort,
        }}
        onResetFilters={handleResetFilters}
        onInspectParticipant={(regId) => void loadParticipantDetail(regId)}
      />

      <ParticipantDetailDialog
        open={detailOpen}
        isLoading={detailLoading}
        error={detailError}
        participant={detailRecord}
        onOpenChange={(nextOpen) => {
          setDetailOpen(nextOpen);
          if (!nextOpen) {
            setDetailError(null);
          }
        }}
        onRetry={() => {
          if (selectedId) void loadParticipantDetail(selectedId);
        }}
      />
    </div>
  );
}
