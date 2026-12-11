import { PageContainer } from "@/components/layout/PageContainer";

export default function EventsLoading() {
  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="h-3 w-28 animate-pulse rounded bg-surface-muted" />
          <div className="h-7 w-56 animate-pulse rounded bg-surface-muted" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-surface-muted" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-md bg-surface-muted" />
      </div>

      <div className="h-11 w-full animate-pulse rounded-xl bg-surface-muted" />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="h-72 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70"
          />
        ))}
      </div>
    </PageContainer>
  );
}
