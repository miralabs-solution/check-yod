import Link from "next/link";
import { CalendarDays, Users, ArrowRight, ShieldCheck } from "lucide-react";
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
      .limit(10);
    return data ?? [];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const openEvents = await getOpenEvents();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-between px-5 py-10">
      <div>
        <div className="mb-8 rounded-3xl bg-gradient-to-br from-[#7a0922] via-[#8d142c] to-[#560718] p-7 text-white shadow-md ring-1 ring-amber-400/20">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-300/20 px-3.5 py-1 text-sm font-medium text-amber-100">
            <Users className="h-4 w-4" />
            ระบบเช็กยอดผู้เข้าร่วมงาน
          </div>
          <h1 className="mt-4 text-3xl font-bold leading-snug">
            แจ้งจำนวนคนที่จะเข้าร่วมงาน
            <br />
            ง่าย เร็ว ไม่ต้องล็อกอิน
          </h1>
          <p className="mt-3 text-lg text-rose-50">
            เลือกงานที่เปิดรับยอดด้านล่าง หรือเปิดจากลิงก์ที่ได้รับในกลุ่ม LINE ได้ทันที
          </p>
        </div>

        <section aria-label="งานที่กำลังเปิดรับแจ้งยอด">
          <h2 className="mb-4 text-xl font-bold text-stone-900">
            งานที่กำลังเปิดรับแจ้งยอด
          </h2>

          {openEvents.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-600">
              <p className="text-lg font-medium text-stone-800">
                ยังไม่มีงานที่เปิดรับยอดในขณะนี้
              </p>
              <p className="mt-1 text-base">
                กรุณาเปิดลิงก์จากกลุ่ม LINE ของงาน หรือติดต่อเจ้าหน้าที่
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {openEvents.map((event) => (
                <Link
                  key={event.id}
                  href={`/e/${event.slug}`}
                  className="group block rounded-2xl border-2 border-stone-200 bg-white p-5 shadow-xs transition hover:border-[#800020] hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-xl font-bold text-stone-900 group-hover:text-[#800020]">
                        {event.title}
                      </h3>
                      <p className="mt-1.5 flex items-center gap-2 text-base text-stone-600">
                        <CalendarDays className="h-4 w-4 shrink-0 text-[#800020]" />
                        <span>{formatEventDate(event.event_date)}</span>
                      </p>
                      <p className="mt-1 text-base text-stone-600">📍 {event.venue}</p>
                    </div>
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[#800020] transition group-hover:bg-[#800020] group-hover:text-white">
                      <ArrowRight className="h-6 w-6" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <footer className="mt-12 border-t border-stone-200 pt-6 text-center">
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-stone-600 transition hover:bg-rose-50 hover:text-[#800020]"
        >
          <ShieldCheck className="h-4 w-4" />
          สำหรับเจ้าหน้าที่ (เข้าสู่ระบบ Admin)
        </Link>
      </footer>
    </main>
  );
}
