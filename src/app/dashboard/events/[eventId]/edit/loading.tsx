import { PageContainer } from "@/components/layout/PageContainer";

export default function EditEventLoading() {
  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="h-3 w-32 animate-pulse rounded bg-surface-muted" />
          <div className="h-7 w-72 max-w-full animate-pulse rounded bg-surface-muted" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-surface-muted" />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="h-9 w-36 animate-pulse rounded-md bg-surface-muted" />
          <div className="h-9 w-28 animate-pulse rounded-md bg-surface-muted" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="h-64 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70" />
          <div className="h-56 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70" />
        </div>
        <div className="space-y-6 lg:col-span-4">
          <div className="h-48 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70" />
          <div className="h-64 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70" />
        </div>
      </div>
    </PageContainer>
  );
}
