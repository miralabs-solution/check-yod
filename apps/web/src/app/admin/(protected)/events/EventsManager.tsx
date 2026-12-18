"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Plus,
  Calendar,
  MapPin,
  Users,
  ExternalLink,
  Power,
  Pencil,
  X,
  Check,
} from "lucide-react";
import type { EventRow } from "@nab-toh/db";
import {
  createEventAction,
  toggleEventStatusAction,
  updateEventAction,
} from "../actions";

export function EventsManager({ events }: { events: EventRow[] }) {
  const [showCreate, setShowCreate] = useState(events.length === 0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCreate(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createEventAction(formData);
      if (!res.ok) {
        setError(res.error ?? "สร้างงานไม่สำเร็จ");
      } else {
        setShowCreate(false);
      }
    });
  }

  function handleUpdate(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await updateEventAction(formData);
      if (!res.ok) {
        setError(res.error ?? "แก้ไขงานไม่สำเร็จ");
      } else {
        setEditingId(null);
      }
    });
  }

  function handleToggleStatus(event: EventRow) {
    const nextStatus = event.status === "open" ? "closed" : "open";
    startTransition(async () => {
      const res = await toggleEventStatusAction(event.id, nextStatus);
      if (!res.ok) {
        setError(res.error ?? "เปลี่ยนสถานะไม่สำเร็จ");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">จัดการงานสมาคม</h1>
          <p className="mt-1 text-sm text-slate-600">
            สร้างงานใหม่ เปิด/ปิดรับยอดออนไลน์ หรือเข้าไปดูแดชบอร์ดสรุปโต๊ะของแต่ละงาน
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "ปิดฟอร์ม" : "สร้างงานใหม่"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {showCreate && (
        <form
          action={handleCreate}
          className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm"
        >
          <h2 className="mb-4 text-lg font-bold text-slate-900">สร้างงานใหม่</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                ชื่องาน *
              </label>
              <input
                name="title"
                required
                placeholder="เช่น งานคืนสู่เหย้าสมาคมศิษย์เก่า 2569"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Slug (ลิงก์ `/e/[slug]`) *
              </label>
              <input
                name="slug"
                required
                placeholder="reunion-2026"
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                จำนวนคนต่อโต๊ะ *
              </label>
              <input
                name="seats_per_table"
                type="number"
                min={1}
                max={50}
                defaultValue={10}
                required
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                วัน-เวลาจัดงาน *
              </label>
              <input
                name="event_date"
                required
                placeholder="เสาร์ที่ 14 พ.ย. 2569 เวลา 18:00 น."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                สถานที่จัดงาน *
              </label>
              <input
                name="venue"
                required
                placeholder="หอประชุมใหญ่สมาคมศิษย์เก่า"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                เบอร์โทร / LINE เจ้าหน้าที่ (สำหรับรุ่นใหญ่ที่ไม่สะดวกกดลิงก์) *
              </label>
              <input
                name="staff_contact"
                required
                placeholder="081-234-5678 (คุณนิด) หรือ LINE: @alumni"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {isPending ? "กำลังบันทึก..." : "บันทึกและเปิดรับยอด"}
            </button>
          </div>
        </form>
      )}

      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          ยังไม่มีงานในระบบ กดปุ่ม &ldquo;สร้างงานใหม่&rdquo; เพื่อเริ่มต้นใช้งาน
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((event) => {
            const isEditing = editingId === event.id;
            const isOpen = event.status === "open";

            if (isEditing) {
              return (
                <form
                  key={event.id}
                  action={handleUpdate}
                  className="rounded-2xl border-2 border-emerald-400 bg-white p-5 shadow-sm"
                >
                  <input type="hidden" name="id" value={event.id} />
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-bold text-slate-900">แก้ไขข้อมูลงาน</h3>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    <input
                      name="title"
                      defaultValue={event.title}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      placeholder="ชื่องาน"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        name="slug"
                        defaultValue={event.slug}
                        required
                        className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                        placeholder="slug"
                      />
                      <input
                        name="seats_per_table"
                        type="number"
                        min={1}
                        max={50}
                        defaultValue={event.seats_per_table}
                        required
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        placeholder="คน/โต๊ะ"
                      />
                    </div>
                    <input
                      name="event_date"
                      defaultValue={event.event_date}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      placeholder="วัน-เวลา"
                    />
                    <input
                      name="venue"
                      defaultValue={event.venue}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      placeholder="สถานที่"
                    />
                    <input
                      name="staff_contact"
                      defaultValue={event.staff_contact}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      placeholder="ติดต่อเจ้าหน้าที่"
                    />
                  </div>

                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-4 w-4" />
                      บันทึก
                    </button>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={event.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isOpen
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {isOpen ? "● เปิดรับยอด" : "● ปิดรับยอดแล้ว"}
                      </span>
                      <h2 className="mt-2 text-lg font-bold text-slate-900">
                        {event.title}
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        /e/{event.slug}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingId(event.id)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="แก้ไขข้อมูลงาน"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 space-y-1.5 text-sm text-slate-600">
                    <p className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>{event.event_date}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>{event.venue}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Users className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>โต๊ะละ {event.seats_per_table} คน · ติดต่อ: {event.staff_contact}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <Link
                    href={`/admin/events/${event.id}`}
                    className="flex-1 rounded-xl bg-slate-900 px-4 py-2 text-center text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    เปิดแดชบอร์ดสรุปยอด
                  </Link>

                  <Link
                    href={`/e/${event.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    title="เปิดหน้าฟอร์มสมาชิก"
                  >
                    <ExternalLink className="h-4 w-4" />
                    ฟอร์ม
                  </Link>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleToggleStatus(event)}
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                      isOpen
                        ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    }`}
                  >
                    <Power className="h-4 w-4" />
                    {isOpen ? "ปิดรับยอด" : "เปิดรับยอด"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
