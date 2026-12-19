import Link from "next/link";
import { CalendarDays, Layers, LogOut, Users, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { signOutAdminAction } from "../login/actions";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { admin } = await requireAdmin();

  return (
    <div className="min-h-screen bg-[#faf8f6]">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/admin/events"
              className="flex items-center gap-2.5 text-lg font-bold text-[#800020]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#800020] text-sm font-bold text-amber-100 ring-1 ring-amber-400/50">
                ชย
              </span>
              <span>เช็กยอด Admin</span>
            </Link>

            <nav className="hidden items-center gap-1 sm:flex">
              <Link
                href="/admin/events"
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-stone-700 transition hover:bg-rose-50 hover:text-[#800020]"
              >
                <CalendarDays className="h-4 w-4" />
                จัดการงาน
              </Link>
              <Link
                href="/admin/groups"
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-stone-700 transition hover:bg-rose-50 hover:text-[#800020]"
              >
                <Layers className="h-4 w-4" />
                ชุดกลุ่มกลาง
              </Link>
              <Link
                href="/admin/staff"
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-stone-700 transition hover:bg-rose-50 hover:text-[#800020]"
              >
                <ShieldCheck className="h-4 w-4" />
                สิทธิ์เจ้าหน้าที่
              </Link>
              <Link
                href="/"
                target="_blank"
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
              >
                <Users className="h-4 w-4" />
                หน้าสมาชิก
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right text-xs sm:block">
              <p className="font-semibold text-stone-800">
                {admin.display_name ?? admin.email}
              </p>
              <p className="text-stone-500">{admin.email}</p>
            </div>
            <form action={signOutAdminAction}>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-medium text-stone-700 transition hover:bg-rose-50 hover:text-[#800020]"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">ออกจากระบบ</span>
              </button>
            </form>
          </div>
        </div>

        {/* Compact mobile nav */}
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-stone-100 px-4 py-1.5 sm:hidden">
          <Link
            href="/admin/events"
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-rose-50 hover:text-[#800020]"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            จัดการงาน
          </Link>
          <Link
            href="/admin/groups"
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-rose-50 hover:text-[#800020]"
          >
            <Layers className="h-3.5 w-3.5" />
            ชุดกลุ่มกลาง
          </Link>
          <Link
            href="/admin/staff"
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-rose-50 hover:text-[#800020]"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            สิทธิ์เจ้าหน้าที่
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
