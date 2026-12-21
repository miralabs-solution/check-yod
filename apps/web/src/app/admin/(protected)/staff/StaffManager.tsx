"use client";

import { useState, useTransition } from "react";
import { UserPlus, Shield, Loader2 } from "lucide-react";
import type { AdminUserRow } from "@check-yod/db";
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
        setSuccess("บันทึกสิทธิ์เจ้าหน้าที่เรียบร้อยแล้ว");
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
    <div className="animate-fade-up space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
          สิทธิ์เจ้าหน้าที่
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          เฉพาะอีเมลที่อยู่ในรายการและเปิดใช้งานเท่านั้นที่เข้าสู่ระบบจัดการงานได้
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800">
          {success}
        </div>
      )}

      <form
        action={handleAdd}
        className="rounded-xl border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
      >
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-neutral-900">
          <UserPlus className="h-4 w-4 text-[#7a1228]" strokeWidth={1.75} />
          เพิ่มเจ้าหน้าที่ใหม่
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-4">
          <input
            name="email"
            type="email"
            required
            placeholder="อีเมลเจ้าหน้าที่"
            className="h-9 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-[#7a1228] sm:col-span-2"
          />
          <input
            name="display_name"
            placeholder="ชื่อที่แสดง"
            className="h-9 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-[#7a1228]"
          />
          <div className="flex gap-2">
            <select
              name="role"
              defaultValue="staff"
              className="h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-sm outline-none focus:border-[#7a1228]"
            >
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#7a1228] px-3.5 text-sm font-medium text-white transition-all hover:bg-[#610d1f] active:scale-[0.98] disabled:opacity-60"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              เพิ่ม
            </button>
          </div>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200/80 bg-neutral-50/70 text-xs font-medium text-neutral-500">
            <tr>
              <th className="px-4 py-3">อีเมล</th>
              <th className="px-4 py-3">ชื่อ</th>
              <th className="px-4 py-3">บทบาท</th>
              <th className="px-4 py-3">สถานะ</th>
              <th className="px-4 py-3 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {staffList.map((item) => (
              <tr key={item.id} className="hover:bg-neutral-50/60">
                <td className="px-4 py-3 font-medium text-neutral-900">
                  {item.email}
                  {item.id === currentAdminId && (
                    <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-500">
                      คุณ
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-neutral-600">{item.display_name ?? "—"}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">
                    <Shield className="h-3 w-3" />
                    {item.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        item.is_active ? "bg-emerald-500" : "bg-neutral-300"
                      }`}
                    />
                    {item.is_active ? "ใช้งานได้" : "ระงับสิทธิ์"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {item.id !== currentAdminId && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggle(item)}
                      className="rounded-md border border-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-50 hover:text-neutral-950"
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
