import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, History } from "lucide-react";
import { getPlatformAdminOrganizationDetail } from "@/lib/admin/queries";
import { AdminAccessFallback } from "@/components/admin/AdminAccessFallback";
import { OrganizationStatusControl } from "@/components/admin/AdminMutationDialogs";
import { PageHeading } from "@/components/common/PageHeading";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Organization Detail | Admin Console",
};

export default async function AdminOrganizationDetailPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const res = await getPlatformAdminOrganizationDetail(organizationId);

  if (!res.ok) {
    if (res.kind === "not_found") notFound();
    if (res.kind === "unauthenticated") return null;
    return <AdminAccessFallback kind={res.kind} email={res.email} />;
  }

  const { organization, events, statusHistory } = res.detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" asChild>
          <Link href="/admin/organizations">
            <ArrowLeft className="h-3.5 w-3.5" />
            All Organizations
          </Link>
        </Button>

        <OrganizationStatusControl
          organizationId={organization.id}
          organizationName={organization.organizationName}
          currentStatus={organization.status}
        />
      </div>

      <PageHeading
        eyebrow="Tenant Inspection"
        title={organization.organizationName}
        description={`${organization.email}${organization.phone ? ` · ${organization.phone}` : ""} · Current status: ${organization.status}`}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink-900">
              <CalendarDays className="h-4 w-4 text-cobalt-700" />
              Organization Events ({events.length})
            </h2>
          </div>

          {events.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-muted)]">
              This organization has not created any events yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink-900">
                      {ev.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      /event/{ev.slug} · {ev.registrationCount} registration(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="muted" className="text-[10px] capitalize">
                      {ev.status}
                    </Badge>
                    {ev.moderationStatus === "taken_down" && (
                      <Badge variant="orange" className="text-[10px]">
                        Taken Down
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-3">
          <div className="border-b border-[var(--border-subtle)] pb-3">
            <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink-900">
              <History className="h-4 w-4 text-cobalt-700" />
              Status History
            </h2>
          </div>

          {statusHistory.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-muted)]">
              No administrative status transitions recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {statusHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-ivory-soft p-3 text-xs space-y-1"
                >
                  <p className="font-semibold text-ink-900">
                    {item.previousStatus} → {item.newStatus}
                  </p>
                  <p className="text-[var(--text-secondary)]">{item.reason}</p>
                  <p className="text-[10.5px] text-[var(--text-muted)]">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
