import Link from "next/link";
import type { Metadata } from "next";
import { Flag } from "lucide-react";
import { getPlatformAdminReports } from "@/lib/admin/queries";
import { AdminAccessFallback } from "@/components/admin/AdminAccessFallback";
import { ReportReviewControls } from "@/components/admin/AdminMutationDialogs";
import { PageHeading } from "@/components/common/PageHeading";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Safety Reports | Admin Console",
};

const REPORT_FILTERS = ["all", "open", "reviewed", "resolved", "dismissed"] as const;

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const query = await searchParams;
  const activeStatus = (query.status ?? "all").trim().toLowerCase();

  const res = await getPlatformAdminReports(activeStatus);
  if (!res.ok) {
    if (res.kind === "unauthenticated") return null;
    return <AdminAccessFallback kind={res.kind} email={res.email} />;
  }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Trust & Safety"
        title="Event Reports"
        description="Triage visitor-submitted reports, document moderator decisions, and optionally take down unsafe event listings."
      />

      <div className="flex flex-wrap gap-2">
        {REPORT_FILTERS.map((statusKey) => {
          const active = activeStatus === statusKey;
          return (
            <Button
              key={statusKey}
              variant={active ? "primary" : "outline"}
              size="sm"
              asChild
              className="capitalize"
            >
              <Link
                href={
                  statusKey === "all"
                    ? "/admin/reports"
                    : `/admin/reports?status=${statusKey}`
                }
              >
                {statusKey}
              </Link>
            </Button>
          );
        })}
      </div>

      <Card className="border-[var(--border-subtle)] bg-surface overflow-hidden">
        {res.reports.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            No reports matching the selected filter.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {res.reports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Flag className="h-3.5 w-3.5 text-coral-600" />
                    <span className="text-sm font-semibold text-ink-900">
                      {rep.eventName}
                    </span>
                    <Badge
                      variant={
                        rep.status === "open"
                          ? "orange"
                          : rep.status === "resolved"
                            ? "blue"
                            : "muted"
                      }
                      className="capitalize text-[10px]"
                    >
                      {rep.status}
                    </Badge>
                    {rep.eventModerationStatus === "taken_down" && (
                      <Badge variant="orange" className="text-[10px]">
                        Event Taken Down
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs font-medium text-ink-900">
                    Reason: {rep.reason}
                  </p>

                  {rep.description && (
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {rep.description}
                    </p>
                  )}

                  {rep.moderationNotes && (
                    <p className="rounded-lg bg-ivory-soft px-3 py-2 text-xs text-ink-900">
                      <strong>Moderator notes:</strong> {rep.moderationNotes}
                    </p>
                  )}

                  <p className="text-[11px] text-[var(--text-muted)]">
                    Organizer: {rep.organizationName} · Submitted{" "}
                    {new Date(rep.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="shrink-0">
                  <ReportReviewControls
                    reportId={rep.id}
                    eventName={rep.eventName}
                    currentStatus={rep.status}
                    eventModerationStatus={rep.eventModerationStatus}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
