import Link from "next/link";
import { CalendarDays, MapPin, ArrowUpRight } from "lucide-react";
import { formatEventDate } from "@check-yod/core";
import { getAdminDb } from "@/lib/supabase/admin";
import type { EventRow } from "@check-yod/db";

export const dynamic = "force-dynamic";

async function getOpenEvents(): Promise<EventRow[]> {
  try {
    const db = getAdminDb();
    const { data } = await db
      .from("events")
      .select("*")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(12);
    return data ?? [];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const openEvents = await getOpenEvents();

  return (
    <div className="min-h-screen bg-[#fafafa]">
      {/* Subtle 2px Maroon top accent line */}
      <div className="h-0.5 w-full bg-[#7a1228]" />

      {/* Minimal Top Bar */}
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 py-6">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#7a1228]" />
          <span className="text-sm font-semibold tracking-tight text-neutral-950">
            check-yod
          </span>
        </div>
        <Link
          href="/admin/events"
          className="text-xs font-medium text-neutral-500 transition-colors hover:text-[#7a1228]"
        >
          สำหรับเจ้าหน้าที่
        </Link>
      </header>

      {/* Main Content */}
      <main className="animate-fade-up mx-auto max-w-2xl px-5 pb-20 pt-6 sm:pt-12">
        <div className="mb-10">
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-neutral-950 sm:text-4xl">
            เช็กยอดผู้เข้าร่วมงาน
          </h1>
          <p className="mt-2.5 text-base leading-relaxed text-neutral-500">
            เลือกงานที่เปิดรับแจ้งยอดด้านล่าง หรือเปิดจากลิงก์ที่ได้รับได้เลยโดยไม่ต้องล็อกอิน
          </p>
        </div>

        <section aria-label="งานที่กำลังเปิดรับแจ้งยอด">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-medium uppercase tracking-wider text-neutral-400">
              เปิดรับแจ้งยอดอยู่
            </h2>
            {openEvents.length > 0 && (
              <span className="text-xs tabular-nums text-neutral-400">
                {openEvents.length} งาน
              </span>
            )}
          </div>

          {openEvents.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200/80 bg-white px-6 py-14 text-center">
              <p className="text-sm font-medium text-neutral-800">
                ยังไม่มีงานที่เปิดรับแจ้งยอดในขณะนี้
              </p>
              <p className="mt-1 text-sm text-neutral-400">
                กรุณาเปิดจากลิงก์ที่ได้รับในกลุ่ม หรือติดต่อเจ้าหน้าที่ผู้จัดงาน
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-200/70 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              {openEvents.map((event) => (
                <Link
                  key={event.id}
                  href={`/e/${event.slug}`}
                  className="group flex items-center justify-between gap-4 px-5 py-5 transition-colors hover:bg-neutral-50/80 sm:px-6"
                >
                  <div className="min-w-0 space-y-1.5">
                    <h3 className="truncate text-lg font-semibold tracking-[-0.015em] text-neutral-950 transition-colors group-hover:text-[#7a1228]">
                      {event.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-neutral-400" strokeWidth={1.75} />
                        {formatEventDate(event.event_date)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-neutral-400" strokeWidth={1.75} />
                        {event.venue}
                      </span>
                    </div>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-400 transition-all group-hover:border-[#7a1228] group-hover:bg-[#7a1228] group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
