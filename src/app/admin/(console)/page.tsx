import Link from "next/link";
import type { Metadata } from "next";
import {
  Building2,
  CalendarDays,
  FileClock,
  Flag,
  TicketCheck,
} from "lucide-react";
import { getPlatformAdminOverview } from "@/lib/admin/queries";
import { AdminAccessFallback } from "@/components/admin/AdminAccessFallback";
import { RegistrationTrendCard } from "@/components/dashboard/RegistrationTrendCard";
import { PageHeading } from "@/components/common/PageHeading";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Platform Overview | Admin Console",
};

export default async function PlatformAdminOverviewPage() {
  const res = await getPlatformAdminOverview();

  if (!res.ok) {
    if (res.kind === "unauthenticated") return null;
    return <AdminAccessFallback kind={res.kind} email={res.email} />;
  }

  const { metrics, registrationTrend, recentReports, recentAuditLogs } =
    res.data;

  const cards = [
    {
      label: "Organizations",
      value: metrics.totalOrganizations,
      sub: `${metrics.activeOrganizations} active · ${metrics.suspendedOrganizations} suspended`,
      icon: Building2,
      href: "/admin/organizations",
    },
    {
      label: "Platform Events",
      value: metrics.totalEvents,
      sub: `${metrics.publishedEvents} live · ${metrics.takenDownEvents} taken down`,
      icon: CalendarDays,
      href: "/admin/events",
    },
    {
      label: "Total Registrations",
      value: metrics.totalRegistrations,
      sub: "Across all hosted events",
      icon: TicketCheck,
      href: "/admin/events",
    },
    {
      label: "Open Safety Reports",
      value: metrics.openReports,
      sub: "Awaiting moderator triage",
      icon: Flag,
      href: "/admin/reports",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Platform Governance"
        title="Platform Overview"
        description="Monitor organization health, live event moderation, visitor safety reports, and immutable operator audit logs."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/reports">
                Review Reports ({metrics.openReports})
              </Link>
            </Button>
            <Button variant="primary" size="sm" asChild>
              <Link href="/admin/organizations">Manage Organizations</Link>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} href={card.href} className="group block">
              <Card className="h-full border-[var(--border-subtle)] bg-surface p-5 transition-shadow group-hover:shadow-[var(--shadow-sm)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                      {card.label}
                    </p>
                    <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 tabular-nums">
                      {card.value.toLocaleString()}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-ivory-soft text-cobalt-700">
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
                <p className="mt-3 text-xs text-[var(--text-secondary)]">
                  {card.sub}
                </p>
              </Card>
            </Link>
          );
        })}
      </div>

      <RegistrationTrendCard trend={registrationTrend} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-[var(--border-subtle)] bg-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-coral-600" />
              <h2 className="font-display text-sm font-semibold text-ink-900">
                Recent Event Reports
              </h2>
            </div>
            <Link
              href="/admin/reports"
              className="text-xs font-semibold text-cobalt-700 hover:underline"
            >
              View All
            </Link>
          </div>

          {recentReports.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
              No event reports have been submitted.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {recentReports.map((rep) => (
                <div key={rep.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-ink-900">
                      {rep.eventName}
                    </p>
                    <Badge
                      variant={rep.status === "open" ? "orange" : "muted"}
                      className="text-[10px] capitalize"
                    >
                      {rep.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {rep.reason}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {rep.organizationName} ·{" "}
                    {new Date(rep.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="border-[var(--border-subtle)] bg-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="flex items-center gap-2">
              <FileClock className="h-4 w-4 text-cobalt-700" />
              <h2 className="font-display text-sm font-semibold text-ink-900">
                Recent Admin Audit Activity
              </h2>
            </div>
            <Link
              href="/admin/audit-logs"
              className="text-xs font-semibold text-cobalt-700 hover:underline"
            >
              Full Audit Log
            </Link>
          </div>

          {recentAuditLogs.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
              No administrative actions recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {recentAuditLogs.map((log) => (
                <div key={log.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <code className="rounded bg-surface-muted px-1.5 py-0.5 text-[11px] font-semibold text-ink-900">
                      {log.action}
                    </code>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {log.reason && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {log.reason}
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--text-muted)]">
                    By {log.actorEmail} · {log.targetType}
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
