import Link from "next/link";
import type { Metadata } from "next";
import { Building2, Search } from "lucide-react";
import { getPlatformAdminOrganizations } from "@/lib/admin/queries";
import { AdminAccessFallback } from "@/components/admin/AdminAccessFallback";
import { PageHeading } from "@/components/common/PageHeading";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Organizations | Admin Console",
};

export default async function AdminOrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; status?: string }>;
}) {
  const query = await searchParams;
  const search = (query.search ?? "").trim();
  const status = (query.status ?? "all").trim();

  const res = await getPlatformAdminOrganizations({ search, status });
  if (!res.ok) {
    if (res.kind === "unauthenticated") return null;
    return <AdminAccessFallback kind={res.kind} email={res.email} />;
  }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Platform Governance"
        title="Organizations"
        description="Inspect tenant workspaces, monitor event volume, and activate or suspend organizations."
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
              placeholder="Search organization name or contact email..."
              className="pl-9"
            />
          </div>
          <select
            name="status"
            defaultValue={status}
            className="h-10 rounded-lg border border-input bg-surface px-3 text-xs font-medium text-ink-900"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
          <Button type="submit" variant="primary" size="sm">
            Apply Filters
          </Button>
        </form>
      </Card>

      <Card className="border-[var(--border-subtle)] bg-surface overflow-hidden">
        {res.organizations.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            No matching organizations found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-ivory-soft text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  <th className="py-3 pl-5 pr-3">Organization</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Events</th>
                  <th className="py-3 px-3">Registrations</th>
                  <th className="py-3 px-3">Created</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {res.organizations.map((org) => (
                  <tr key={org.id} className="hover:bg-ivory-soft/50">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <Building2 className="h-4 w-4 shrink-0 text-cobalt-700" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink-900">
                            {org.organizationName}
                          </p>
                          <p className="truncate text-xs text-[var(--text-muted)]">
                            {org.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <Badge
                        variant={
                          org.status === "active"
                            ? "blue"
                            : org.status === "suspended"
                              ? "orange"
                              : "muted"
                        }
                        className="capitalize text-[11px]"
                      >
                        {org.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-3 text-xs tabular-nums text-ink-900">
                      {org.eventCount.toLocaleString()}{" "}
                      <span className="text-[var(--text-muted)]">
                        ({org.publishedEventCount} live)
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-medium tabular-nums text-ink-900">
                      {org.registrationCount.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-[var(--text-secondary)]">
                      {new Date(org.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/admin/organizations/${org.id}`}>
                          Inspect
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
