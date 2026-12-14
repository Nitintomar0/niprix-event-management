import { PageContainer } from "@/components/layout/PageContainer";

export default function DashboardOverviewLoading() {
  return (
    <PageContainer className="space-y-6 py-5 sm:py-6">
      {/* Header Skeleton */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--overview-divider)] pb-5 lg:flex-row lg:items-end">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="h-3.5 w-28 animate-pulse rounded bg-[#E7E0D0]" />
            <div className="h-5 w-32 animate-pulse rounded-full bg-[#F2E5C7]" />
          </div>
          <div className="h-9 w-72 animate-pulse rounded-md bg-[#E7E0D0] sm:w-96" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[#EDE7D9]" />
        </div>
        <div className="flex flex-wrap gap-2.5">
          <div className="h-10 w-36 animate-pulse rounded-full bg-[#FFFEFB]" />
          <div className="h-10 w-24 animate-pulse rounded-full bg-[#FFFEFB]" />
          <div className="h-10 w-32 animate-pulse rounded-full bg-[#EED59B]" />
        </div>
      </div>

      {/* 2x2 Metrics + Dark Spotlight Skeleton */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-7">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-[126px] rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] p-4.5"
            >
              <div className="h-4 w-28 animate-pulse rounded bg-[#EDE6D6]" />
              <div className="mt-5 h-7 w-12 animate-pulse rounded bg-[#E5DEC9]" />
            </div>
          ))}
        </div>
        <div className="flex min-h-[268px] flex-col justify-between rounded-2xl border border-[rgba(229,185,105,0.28)] bg-[#141310] p-6 xl:col-span-5">
          <div className="space-y-3">
            <div className="h-4 w-36 animate-pulse rounded bg-[#2B261D]" />
            <div className="h-7 w-56 animate-pulse rounded bg-[#2F2A21]" />
            <div className="h-4 w-64 animate-pulse rounded bg-[#25211A]" />
          </div>
          <div className="h-4 w-32 animate-pulse rounded bg-[#362E1F]" />
        </div>
      </div>

      {/* Upcoming Events Skeleton */}
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="h-3 w-24 animate-pulse rounded bg-[#E7E0D0]" />
          <div className="h-7 w-48 animate-pulse rounded bg-[#E7E0D0]" />
        </div>
        <div className="h-52 animate-pulse rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)]" />
      </div>
    </PageContainer>
  );
}
