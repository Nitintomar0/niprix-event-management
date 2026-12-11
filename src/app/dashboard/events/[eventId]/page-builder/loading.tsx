export default function PageBuilderLoading() {
  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col bg-canvas">
      <div className="border-b border-[var(--border-subtle)] bg-surface px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-28 animate-pulse rounded-md bg-surface-muted" />
            <div className="space-y-1.5">
              <div className="h-3 w-32 animate-pulse rounded bg-surface-muted" />
              <div className="h-5 w-48 animate-pulse rounded bg-surface-muted" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-20 animate-pulse rounded-full bg-surface-muted" />
            <div className="h-9 w-24 animate-pulse rounded-md bg-surface-muted" />
            <div className="h-9 w-32 animate-pulse rounded-md bg-surface-muted" />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-5 xl:h-[calc(100dvh-160px)] xl:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/70 xl:col-span-3 xl:h-full" />
          <div className="h-96 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/70 xl:col-span-4 xl:h-full" />
          <div className="hidden animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/70 xl:col-span-5 xl:block xl:h-full" />
        </div>
      </div>
    </div>
  );
}
