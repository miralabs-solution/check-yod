import { Skeleton } from "@/components/ui/skeleton";

export default function PublicEventLoading() {
  return (
    <main className="min-h-screen bg-[#fafafa] pb-16">
      <div className="h-0.5 w-full bg-[#7a1228]" />
      <div className="mx-auto max-w-lg px-5 pt-8 sm:pt-12">
        <div className="space-y-3">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-8 w-72 max-w-full" />
          <div className="flex gap-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>

        <div className="mt-8 space-y-4 rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-6 w-48" />
          </div>
          <Skeleton className="h-12 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
