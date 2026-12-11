export default function PublicEventLoading() {
  return (
    <div className="min-h-dvh bg-canvas">
      <div className="border-b border-[var(--border-subtle)] bg-surface px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="h-7 w-40 animate-pulse rounded bg-surface-muted" />
          <div className="h-8 w-28 animate-pulse rounded-md bg-surface-muted" />
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div className="h-72 animate-pulse rounded-3xl bg-surface-muted/80" />
        <div className="h-12 animate-pulse rounded-2xl bg-surface-muted/70" />
        <div className="h-64 animate-pulse rounded-2xl bg-surface-muted/60" />
        <div className="h-80 animate-pulse rounded-2xl bg-surface-muted/60" />
      </div>
    </div>
  );
}
