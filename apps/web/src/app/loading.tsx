import { Skeleton } from "@/components/ui/skeleton";

export default function HomeLoading() {
  return (
    <div className="min-h-screen bg-[#fafafa]">
      <div className="h-0.5 w-full bg-[#7a1228]" />
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 py-6">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-20" />
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-6 sm:pt-12">
        <div className="mb-10 space-y-3">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
        <div className="mb-3">
          <Skeleton className="h-3.5 w-28" />
        </div>
        <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between gap-4 px-5 py-5 sm:px-6">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-56" />
                <Skeleton className="h-4 w-72 max-w-full" />
              </div>
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
