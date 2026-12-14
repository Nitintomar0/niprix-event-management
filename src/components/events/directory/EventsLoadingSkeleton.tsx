import { PageContainer } from "@/components/layout/PageContainer";

export function EventsLoadingSkeleton() {
  return (
    <PageContainer className="space-y-6 py-5 sm:py-6">
      {/* Header Skeleton */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--overview-divider)] pb-5 sm:flex-row sm:items-end">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="h-3 w-28 animate-pulse rounded bg-[#E7E0D0]" />
            <div className="h-5 w-36 animate-pulse rounded-full bg-[#F2E5C7]" />
          </div>
          <div className="h-9 w-52 animate-pulse rounded-md bg-[#E7E0D0]" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-[#EDE7D9]" />
        </div>
        <div className="h-10 w-full animate-pulse rounded-full bg-[#EED59B] sm:w-36" />
      </div>

      {/* Summary Metric Skeletons */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-[116px] rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] p-4"
          >
            <div className="h-4 w-24 animate-pulse rounded bg-[#EDE6D6]" />
            <div className="mt-4 h-7 w-12 animate-pulse rounded bg-[#E5DEC9]" />
            <div className="mt-3 h-3 w-28 animate-pulse rounded bg-[#EFEAE0]" />
          </div>
        ))}
      </div>

      {/* Controls Toolbar Skeleton */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)] p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row">
          <div className="h-10 w-full animate-pulse rounded-full bg-[#F2ECE0] sm:max-w-sm" />
          <div className="h-10 w-full animate-pulse rounded-full bg-[#F2ECE0] sm:w-44" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-56 animate-pulse rounded-full bg-[#F2ECE0]" />
          <div className="h-9 w-20 animate-pulse rounded-full bg-[#F2ECE0]" />
        </div>
      </div>

      {/* 3-Column Event Card Skeletons */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-2xl border border-[var(--overview-divider)] bg-[var(--overview-card-bg)]"
          >
            <div className="flex h-36 flex-col justify-between bg-[#1A1813] p-4">
              <div className="flex items-center justify-between">
                <div className="h-5 w-18 animate-pulse rounded-full bg-[#2C2820]" />
                <div className="h-5 w-20 animate-pulse rounded-full bg-[#2C2820]" />
              </div>
              <div className="h-3.5 w-24 animate-pulse rounded bg-[#2E291F]" />
            </div>
            <div className="space-y-3 p-5">
              <div className="h-3 w-24 animate-pulse rounded bg-[#F2E5C7]" />
              <div className="h-6 w-3/4 animate-pulse rounded bg-[#E7E0D0]" />
              <div className="space-y-1.5 pt-1">
                <div className="h-3.5 w-2/3 animate-pulse rounded bg-[#EDE7D9]" />
                <div className="h-3.5 w-1/2 animate-pulse rounded bg-[#EDE7D9]" />
              </div>
              <div className="border-t border-[rgba(36,32,25,0.08)] pt-3">
                <div className="h-2 w-full animate-pulse rounded-full bg-[#EFE9DC]" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </PageContainer>
  );
}
