"use client";

import { useState, useTransition } from "react";
import { UserPlus, Shield, CheckCircle2, XCircle } from "lucide-react";
import type { AdminUserRow } from "@nab-toh/db";
import { onboardAdminUserAction, toggleAdminActiveAction } from "../actions";

export function StaffManager({
  staffList,
  currentAdminId,
}: {
  staffList: AdminUserRow[];
  currentAdminId: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAdd(formData: FormData) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await onboardAdminUserAction(formData);
      if (!res.ok) {
        setError(res.error ?? "เพิ่มเจ้าหน้าที่ไม่สำเร็จ");
      } else {
        setSuccess("บันทึกสิทธิ์เจ้าหน้าที่เรียบร้อยแล้ว สามารถใช้อีเมลนี้เข้าสู่ระบบได้ทันที");
      }
    });
  }

  function handleToggle(item: AdminUserRow) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await toggleAdminActiveAction(item.id, !item.is_active);
      if (!res.ok) {
        setError(res.error ?? "เปลี่ยนสถานะไม่สำเร็จ");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          จัดการสิทธิ์เจ้าหน้าที่ (Admin Onboarding)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          เฉพาะอีเมลที่อยู่ในรายการและเปิดใช้งานเท่านั้น ที่สามารถเข้าสู่ระบบ Admin ผ่าน Supabase Auth ได้
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <form
        action={handleAdd}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <UserPlus className="h-4 w-4 text-emerald-600" />
          เพิ่ม / Onboard เจ้าหน้าที่ใหม่
        </h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            name="email"
            type="email"
            required
            placeholder="อีเมลเจ้าหน้าที่ เช่น staff@alumni.or.th"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
          />
          <input
            name="display_name"
            placeholder="ชื่อที่แสดง (เช่น คุณนิด)"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <div className="flex gap-2">
            <select
              name="role"
              defaultValue="staff"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              เพิ่มสิทธิ์
            </button>
          </div>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">อีเมล</th>
              <th className="px-4 py-3">ชื่อเจ้าหน้าที่</th>
              <th className="px-4 py-3">บทบาท</th>
              <th className="px-4 py-3">สถานะ</th>
              <th className="px-4 py-3 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {staffList.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3 font-medium text-slate-900">
                  {item.email}
                  {item.id === currentAdminId && (
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      คุณ
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-700">{item.display_name ?? "-"}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    <Shield className="h-3 w-3" />
                    {item.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {item.is_active ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      ใช้งานได้
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                      <XCircle className="h-4 w-4" />
                      ระงับสิทธิ์
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {item.id !== currentAdminId && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggle(item)}
                      className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {item.is_active ? "ระงับสิทธิ์" : "เปิดใช้งาน"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
