import { PageContainer } from "@/components/layout/PageContainer";

export default function ParticipantsLoading() {
  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="h-3 w-36 animate-pulse rounded bg-surface-muted" />
          <div className="h-7 w-72 max-w-full animate-pulse rounded bg-surface-muted" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-surface-muted" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-md bg-surface-muted" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70"
          />
        ))}
      </div>

      <div className="h-28 w-full animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/60" />

      <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-surface p-4">
        {[0, 1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="h-12 w-full animate-pulse rounded-lg bg-surface-muted/75"
          />
        ))}
      </div>
    </PageContainer>
  );
}
