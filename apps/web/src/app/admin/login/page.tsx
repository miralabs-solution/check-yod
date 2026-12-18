import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  not_onboarded:
    "อีเมลนี้ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบเจ้าหน้าที่ (ยังไม่ได้ Onboard) กรุณาติดต่อผู้ดูแลสมาคม",
  auth_failed: "ไม่สามารถยืนยันตัวตนได้ หรือลิงก์หมดอายุแล้ว กรุณาลองขอใหม่อีกครั้ง",
  missing_token: "ลิงก์ยืนยันไม่สมบูรณ์ กรุณาลองขอใหม่อีกครั้ง",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const current = await getCurrentAdmin();
  if (current) {
    redirect("/admin/events");
  }

  const { error } = await searchParams;
  const initialError = error ? ERROR_MESSAGES[error] ?? "เกิดข้อผิดพลาดในการเข้าสู่ระบบ" : undefined;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <LoginForm initialError={initialError} />
      <p className="mt-6 text-sm text-slate-500">
        <Link href="/" className="underline hover:text-slate-800">
          กลับหน้าหลัก
        </Link>
      </p>
    </main>
  );
}
