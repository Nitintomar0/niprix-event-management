"use client";

import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageContainer className="py-12">
      <Card className="mx-auto max-w-xl border-[var(--border-subtle)] bg-surface p-6 sm:p-8">
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cobalt-700">
                Organizer Workspace
              </p>
              <h1 className="mt-1 font-display text-xl font-semibold tracking-tight text-ink-900">
                Unable to render this dashboard view
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                A temporary error interrupted loading this workspace screen. Your
                organization and event data remain safe.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="button" variant="primary" size="sm" onClick={reset}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Screen
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/dashboard">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Dashboard Overview
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </PageContainer>
  );
}
