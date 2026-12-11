export default function TicketsWorkspaceLoading() {
  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col bg-canvas">
      <div className="border-b border-[var(--border-subtle)] bg-surface px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-28 animate-pulse rounded-md bg-surface-muted" />
            <div className="space-y-1.5">
              <div className="h-4 w-44 animate-pulse rounded bg-surface-muted" />
              <div className="h-3 w-36 animate-pulse rounded bg-surface-muted" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-24 animate-pulse rounded-full bg-surface-muted" />
            <div className="h-9 w-28 animate-pulse rounded-md bg-surface-muted" />
            <div className="h-9 w-32 animate-pulse rounded-md bg-surface-muted" />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-32 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/70"
            />
          ))}
        </div>
        <div className="h-28 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/70" />
        <div className="h-48 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/70" />
        <div className="h-80 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/70" />
      </div>
    </div>
  );
}
