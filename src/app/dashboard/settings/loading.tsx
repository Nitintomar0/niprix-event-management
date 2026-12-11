import { PageContainer } from "@/components/layout/PageContainer";

export default function SettingsLoading() {
  return (
    <PageContainer className="space-y-6">
      <div className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
        <div className="h-3 w-36 animate-pulse rounded bg-surface-muted" />
        <div className="h-7 w-64 animate-pulse rounded bg-surface-muted" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded bg-surface-muted" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-4">
          <div className="h-44 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70" />
          <div className="h-36 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70" />
        </div>
        <div className="lg:col-span-8 space-y-6">
          <div className="h-80 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70" />
          <div className="h-64 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70" />
        </div>
      </div>
    </PageContainer>
  );
}
