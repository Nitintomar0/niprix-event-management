"use client";

import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Layers,
  LayoutTemplate,
  Ticket,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type {
  PublishCheckGroup,
  PublishCheckStatus,
  PublishReadinessReport,
} from "@/types/publishing";

const GROUP_META: Record<
  PublishCheckGroup,
  { title: string; Icon: typeof Layers }
> = {
  event: { title: "Event Core Details", Icon: Layers },
  landing_page: { title: "Landing Page", Icon: LayoutTemplate },
  registration_form: { title: "Registration Form", Icon: ClipboardList },
  ticket_categories: { title: "Tickets & Capacity", Icon: Ticket },
};

const STATUS_META: Record<
  PublishCheckStatus,
  {
    label: string;
    badgeClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  ready: {
    label: "Ready",
    badgeClass:
      "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]",
    Icon: CheckCircle2,
  },
  needs_attention: {
    label: "Needs Attention",
    badgeClass:
      "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]",
    Icon: AlertTriangle,
  },
  action_required: {
    label: "Action Required",
    badgeClass:
      "border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error-text)]",
    Icon: AlertCircle,
  },
};

const GROUP_ORDER: PublishCheckGroup[] = [
  "event",
  "landing_page",
  "registration_form",
  "ticket_categories",
];

export function PublishReadinessChecklist({
  readiness,
}: {
  readiness: PublishReadinessReport;
}) {
  return (
    <Card className="border-[var(--border-subtle)] bg-surface overflow-hidden">
      <div className="border-b border-[var(--border-subtle)] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
              Pre-Publish Verification
            </p>
            <h2 className="mt-0.5 font-display text-lg font-semibold text-ink-900">
              Publish Readiness Checklist
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {readiness.summaryMessage}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 font-semibold text-[var(--status-success-text)] tabular-nums">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {readiness.readyCount} Ready
            </span>
            {readiness.needsAttentionCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-1 font-semibold text-[var(--status-warning-text)] tabular-nums">
                <AlertTriangle className="h-3.5 w-3.5" />
                {readiness.needsAttentionCount} Attention
              </span>
            )}
            {readiness.actionRequiredCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-2.5 py-1 font-semibold text-[var(--status-error-text)] tabular-nums">
                <AlertCircle className="h-3.5 w-3.5" />
                {readiness.actionRequiredCount} Required
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {GROUP_ORDER.map((groupKey) => {
          const groupItems = readiness.items.filter(
            (item) => item.group === groupKey
          );
          if (groupItems.length === 0) return null;
          const groupMeta = GROUP_META[groupKey];
          const GroupIcon = groupMeta.Icon;

          return (
            <div key={groupKey} className="p-5 sm:px-6 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.09em] text-[var(--text-muted)]">
                <GroupIcon className="h-3.5 w-3.5 text-cobalt-700" />
                <span>{groupMeta.title}</span>
              </div>

              <div className="space-y-2.5">
                {groupItems.map((item) => {
                  const statusMeta = STATUS_META[item.status];
                  const StatusIcon = statusMeta.Icon;
                  const showFixButton = item.status !== "ready";

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                          >
                            <StatusIcon className="h-3 w-3 shrink-0" />
                            {statusMeta.label}
                          </span>
                          <h3 className="text-sm font-semibold text-ink-900">
                            {item.label}
                          </h3>
                        </div>
                        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                          {item.message}
                        </p>
                      </div>

                      <Button
                        variant={showFixButton ? "outline" : "ghost"}
                        size="sm"
                        asChild
                        className="self-start shrink-0 sm:self-center text-xs"
                      >
                        <Link href={item.fixHref}>
                          {item.fixLabel}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
