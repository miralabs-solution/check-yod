import Link from "next/link";
import { CalendarDays, Layers, LogOut, ArrowUpRight, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { signOutAdminAction } from "../login/actions";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { admin } = await requireAdmin();

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <div className="h-0.5 w-full bg-[#7a1228]" />
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-7">
            <Link
              href="/admin/events"
              className="flex items-center gap-2 text-sm font-semibold tracking-tight text-neutral-950"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-[#7a1228]" />
              <span>check-yod</span>
            </Link>

            <nav className="hidden items-center gap-1 sm:flex">
              <Link
                href="/admin/events"
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950"
              >
                <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                จัดการงาน
              </Link>
              <Link
                href="/admin/groups"
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950"
              >
                <Layers className="h-3.5 w-3.5" strokeWidth={1.75} />
                ชุดกลุ่มกลาง
              </Link>
              <Link
                href="/admin/staff"
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950"
              >
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                เจ้าหน้าที่
              </Link>
              <Link
                href="/"
                target="_blank"
                className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
              >
                หน้าสมาชิก
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right text-xs sm:block">
              <p className="font-medium text-neutral-800">
                {admin.display_name ?? admin.email}
              </p>
              <p className="text-neutral-400">{admin.email}</p>
            </div>
            <form action={signOutAdminAction}>
              <button
                type="submit"
                className="flex h-8 items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-50 hover:text-neutral-950"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">ออกจากระบบ</span>
              </button>
            </form>
          </div>
        </div>

        {/* Compact mobile nav */}
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-neutral-100 px-4 py-1.5 sm:hidden">
          <Link
            href="/admin/events"
            className="flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            จัดการงาน
          </Link>
          <Link
            href="/admin/groups"
            className="flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
          >
            <Layers className="h-3.5 w-3.5" />
            ชุดกลุ่มกลาง
          </Link>
          <Link
            href="/admin/staff"
            className="flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            เจ้าหน้าที่
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
