import { PageContainer } from "@/components/layout/PageContainer";

export default function DashboardOverviewLoading() {
  return (
    <PageContainer className="space-y-8" aria-busy="true">
      {/* Welcome Skeleton */}
      <div className="space-y-3 border-b border-[var(--border-subtle)] pb-5">
        <div className="h-4 w-48 animate-pulse rounded bg-surface-muted" />
        <div className="h-8 w-80 max-w-full animate-pulse rounded-lg bg-surface-muted" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded bg-surface-muted" />
      </div>

      {/* Metrics + Spotlight Skeleton */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-8">
          <div className="h-32 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface" />
          <div className="h-32 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface" />
          <div className="h-32 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface" />
          <div className="h-32 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface" />
        </div>
        <div className="h-68 animate-pulse rounded-xl bg-ink-900/90 xl:col-span-4" />
      </div>

      {/* Upcoming Events Skeleton */}
      <div className="space-y-4">
        <div className="h-6 w-44 animate-pulse rounded bg-surface-muted" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          <div className="h-64 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface" />
          <div className="h-64 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface" />
          <div className="h-64 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface" />
        </div>
      </div>

      {/* Breakdown & Recent Registrations Skeleton */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="h-80 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface xl:col-span-5" />
        <div className="h-80 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface xl:col-span-7" />
      </div>
    </PageContainer>
  );
}
