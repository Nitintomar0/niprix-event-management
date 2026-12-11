import type { Metadata } from "next";
import { FileClock } from "lucide-react";
import { getPlatformAdminAuditLogs } from "@/lib/admin/queries";
import { AdminAccessFallback } from "@/components/admin/AdminAccessFallback";
import { PageHeading } from "@/components/common/PageHeading";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Admin Audit Logs | Admin Console",
};

export default async function AdminAuditLogsPage() {
  const res = await getPlatformAdminAuditLogs();
  if (!res.ok) {
    if (res.kind === "unauthenticated") return null;
    return <AdminAccessFallback kind={res.kind} email={res.email} />;
  }

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Compliance Trail"
        title="Administrator Audit Logs"
        description="Immutable PostgreSQL ledger of platform operator status changes, event takedowns, restorations, and report decisions."
      />

      <Card className="border-[var(--border-subtle)] bg-surface overflow-hidden">
        {res.logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            No administrative actions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-ivory-soft text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  <th className="py-3 pl-5 pr-3">Action</th>
                  <th className="py-3 px-3">Target</th>
                  <th className="py-3 px-3">Operator</th>
                  <th className="py-3 px-3">Reason</th>
                  <th className="py-3 pl-3 pr-5 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {res.logs.map((log) => (
                  <tr key={log.id} className="hover:bg-ivory-soft/50">
                    <td className="py-3.5 pl-5 pr-3">
                      <code className="inline-flex items-center gap-1.5 rounded bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-ink-900">
                        <FileClock className="h-3 w-3 text-cobalt-700" />
                        {log.action}
                      </code>
                    </td>
                    <td className="py-3.5 px-3 text-xs">
                      <Badge variant="outline" className="text-[10px]">
                        {log.targetType}
                      </Badge>
                      <span className="ml-2 font-mono text-[11px] text-[var(--text-muted)]">
                        {log.targetId.slice(0, 8)}...
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-900">
                      {log.actorEmail}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-[var(--text-secondary)]">
                      {log.reason || "—"}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right text-xs text-[var(--text-muted)] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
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
