import { Skeleton } from "@/components/ui/skeleton";

export default function AdminEventDashboardLoading() {
  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>

      {/* Metric Strip Skeleton */}
      <div className="grid divide-y divide-neutral-200/80 overflow-hidden rounded-xl border border-neutral-200/80 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-2 p-5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-8 w-24" />
          </div>
        ))}
      </div>

      {/* Tabs Skeleton */}
      <div className="flex gap-5 border-b border-neutral-200/80 pb-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-20" />
      </div>

      {/* Table Skeleton */}
      <div className="space-y-2.5 rounded-xl border border-neutral-200/80 bg-white p-5">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    </div>
  );
}
