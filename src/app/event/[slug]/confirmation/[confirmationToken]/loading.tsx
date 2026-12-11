export default function ConfirmationLoading() {
  return (
    <div className="min-h-dvh bg-canvas">
      <div className="border-b border-[var(--border-subtle)] bg-surface px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div className="h-7 w-40 animate-pulse rounded bg-surface-muted" />
          <div className="h-8 w-28 animate-pulse rounded-md bg-surface-muted" />
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="h-[460px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/70" />
      </div>
    </div>
  );
}
