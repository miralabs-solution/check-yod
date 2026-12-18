import Link from "next/link";
import { CalendarDays, Users, ArrowRight, ShieldCheck } from "lucide-react";
import { formatEventDate } from "@nab-toh/core";
import { getAdminDb } from "@/lib/supabase/admin";
import type { EventRow } from "@nab-toh/db";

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
        <div className="mb-8 rounded-3xl bg-gradient-to-br from-emerald-700 to-teal-800 p-7 text-white shadow-md">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-sm font-medium">
            <Users className="h-4 w-4" />
            ระบบนับโต๊ะ &amp; จัดเตรียมที่นั่ง
          </div>
          <h1 className="mt-4 text-3xl font-bold leading-snug">
            แจ้งยอดจำนวนคนแต่ละกลุ่ม
            <br />
            ง่าย เร็ว ไม่ต้องล็อกอิน
          </h1>
          <p className="mt-3 text-lg text-emerald-50">
            เลือกงานที่เปิดรับยอดด้านล่าง หรือเปิดจากลิงก์ที่ได้รับในกลุ่ม LINE ได้ทันที
          </p>
        </div>

        <section aria-label="งานที่กำลังเปิดรับแจ้งยอด">
          <h2 className="mb-4 text-xl font-bold text-slate-900">
            งานที่กำลังเปิดรับแจ้งยอด
          </h2>

          {openEvents.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
              <p className="text-lg font-medium text-slate-800">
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
                  className="group block rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-600 hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-xl font-bold text-slate-900 group-hover:text-emerald-700">
                        {event.title}
                      </h3>
                      <p className="mt-1.5 flex items-center gap-2 text-base text-slate-600">
                        <CalendarDays className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{formatEventDate(event.event_date)}</span>
                      </p>
                      <p className="mt-1 text-base text-slate-600">📍 {event.venue}</p>
                    </div>
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-600 group-hover:text-white">
                      <ArrowRight className="h-6 w-6" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <footer className="mt-12 border-t border-slate-200 pt-6 text-center">
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <ShieldCheck className="h-4 w-4" />
          สำหรับเจ้าหน้าที่สมาคม (เข้าสู่ระบบ Admin)
        </Link>
      </footer>
    </main>
  );
}
