import Link from "next/link";
import type { Metadata } from "next";
import { CalendarDays, ExternalLink, Search, ShieldAlert } from "lucide-react";
import { getPlatformAdminEvents } from "@/lib/admin/queries";
import { AdminAccessFallback } from "@/components/admin/AdminAccessFallback";
import { EventModerationButton } from "@/components/admin/AdminMutationDialogs";
import { PageHeading } from "@/components/common/PageHeading";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Events Moderation | Admin Console",
};

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; moderation?: string }>;
}) {
  const query = await searchParams;
  const search = (query.search ?? "").trim();
  const moderation = (query.moderation ?? "all").trim();

  const res = await getPlatformAdminEvents({ search, moderation });
  if (!res.ok) {
    if (res.kind === "unauthenticated") return null;
    return <AdminAccessFallback kind={res.kind} email={res.email} />;
  }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Content Moderation"
        title="Platform Events"
        description="Search hosted events across all organizations and take down or restore unsafe public listings."
      />

      <Card className="border-[var(--border-subtle)] bg-surface p-4">
        <form
          method="get"
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              name="search"
              defaultValue={search}
              placeholder="Search event name, slug, category, or organization..."
              className="pl-9"
            />
          </div>
          <select
            name="moderation"
            defaultValue={moderation}
            className="h-10 rounded-lg border border-input bg-surface px-3 text-xs font-medium text-ink-900"
          >
            <option value="all">All Moderation States</option>
            <option value="approved">Approved</option>
            <option value="taken_down">Taken Down</option>
          </select>
          <Button type="submit" variant="primary" size="sm">
            Apply Filters
          </Button>
        </form>
      </Card>

      <Card className="border-[var(--border-subtle)] bg-surface overflow-hidden">
        {res.events.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            No matching platform events found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-ivory-soft text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  <th className="py-3 pl-5 pr-3">Event</th>
                  <th className="py-3 px-3">Organization</th>
                  <th className="py-3 px-3">Lifecycle</th>
                  <th className="py-3 px-3">Moderation</th>
                  <th className="py-3 px-3">Registrations</th>
                  <th className="py-3 pl-3 pr-5 text-right">Moderation Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {res.events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-ivory-soft/50">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="flex items-start gap-2.5">
                        <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-700" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink-900">
                            {ev.name}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                            <span>/event/{ev.slug}</span>
                            {ev.status === "published" &&
                              ev.moderationStatus === "approved" && (
                                <Link
                                  href={`/event/${ev.slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 font-medium text-cobalt-700 hover:underline"
                                >
                                  View
                                  <ExternalLink className="h-3 w-3" />
                                </Link>
                              )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-900">
                      <Link
                        href={`/admin/organizations/${ev.organizationId}`}
                        className="font-medium text-cobalt-700 hover:underline"
                      >
                        {ev.organizationName}
                      </Link>
                    </td>
                    <td className="py-3.5 px-3">
                      <Badge variant="muted" className="text-[11px] capitalize">
                        {ev.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-3">
                      {ev.moderationStatus === "taken_down" ? (
                        <Badge variant="orange" className="text-[11px]">
                          Taken Down
                        </Badge>
                      ) : (
                        <Badge variant="blue" className="text-[11px]">
                          Approved
                        </Badge>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-xs tabular-nums text-ink-900">
                      {ev.registrationCount.toLocaleString()} /{" "}
                      {ev.maxCapacity.toLocaleString()}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right">
                      <EventModerationButton
                        eventId={ev.id}
                        eventName={ev.name}
                        moderationStatus={ev.moderationStatus}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {res.recentLogs.length > 0 && (
        <Card className="border-[var(--border-subtle)] bg-surface p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink-900">
            <ShieldAlert className="h-4 w-4 text-cobalt-700" />
            Recent Event Moderation Log
          </h2>
          <div className="divide-y divide-[var(--border-subtle)]">
            {res.recentLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-ink-900">
                    {log.eventName}
                  </span>{" "}
                  —{" "}
                  <span className="font-medium uppercase text-coral-600">
                    {log.action.replace("_", " ")}
                  </span>{" "}
                  ({log.reason})
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
