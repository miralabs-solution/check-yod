import { requireAdmin } from "@/lib/auth";
import { getAdminDb } from "@/lib/supabase/admin";
import { StaffManager } from "./StaffManager";

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  const { admin } = await requireAdmin();
  const db = getAdminDb();

  const { data: staffList } = await db
    .from("admin_users")
    .select("*")
    .order("created_at", { ascending: true });

  return <StaffManager staffList={staffList ?? []} currentAdminId={admin.id} />;
}
