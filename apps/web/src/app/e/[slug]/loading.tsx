import { Skeleton } from "@/components/ui/skeleton";

export default function PublicEventLoading() {
  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Skeleton className="h-44 w-full rounded-3xl" />
      <div className="mt-6 space-y-4 rounded-3xl border border-slate-200 bg-white p-6">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-14 w-full rounded-2xl" />
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </main>
  );
}
