import { Skeleton } from "@/components/ui/skeleton";

export default function AdminStaffLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
      </div>
      <Skeleton className="h-28 w-full rounded-2xl" />
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    </div>
  );
}
