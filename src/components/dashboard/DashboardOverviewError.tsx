"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function DashboardOverviewError() {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);

  const handleRetry = () => {
    setRetrying(true);
    router.refresh();
    window.setTimeout(() => {
      setRetrying(false);
    }, 800);
  };

  return (
    <Card className="mx-auto max-w-xl border-[var(--status-error-border)] bg-surface p-6 sm:p-8">
      <div className="flex flex-col items-start gap-4 sm:flex-row">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error-text)]">
          <AlertTriangle className="h-5 w-5" />
        </span>

        <div className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-ink-900">
            Unable to load organizer metrics
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            A temporary database or connection error interrupted loading your
            organization&apos;s events and registrations. We have not replaced
            your figures with placeholder zeroes.
          </p>

          <div className="pt-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={retrying}
              onClick={handleRetry}
            >
              {retrying ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Refreshing...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Dashboard Sync
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
