import { PageContainer } from "@/components/layout/PageContainer";

export default function EventParticipantsLoading() {
  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="h-9 w-48 animate-pulse rounded-md bg-surface-muted" />
        <div className="h-9 w-36 animate-pulse rounded-md bg-surface-muted" />
      </div>

      <div className="h-44 w-full animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/70"
          />
        ))}
      </div>

      <div className="h-52 w-full animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-muted/60" />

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
