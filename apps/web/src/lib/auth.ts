import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import type { AdminUserRow } from "@check-yod/db";
import { getAdminDb } from "./supabase/admin";
import { createSupabaseServerAuthClient } from "./supabase/server";

function getBootstrapEmails(): Set<string> {
  const raw = process.env.BOOTSTRAP_ADMIN_EMAILS ?? "";
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

/**
 * Checks whether an email is onboarded and active in `admin_users`.
 * If the email is listed in BOOTSTRAP_ADMIN_EMAILS and not yet in DB,
 * it is automatically onboarded as an active 'admin'.
 */
export async function checkOnboardedAdmin(email: string): Promise<AdminUserRow | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const db = getAdminDb();

  const { data: existing, error } = await db
    .from("admin_users")
    .select("*")
    .eq("email", normalized)
    .maybeSingle();

  if (error) {
    console.error("[checkOnboardedAdmin] query error:", error);
    return null;
  }

  if (existing) {
    return existing.is_active ? existing : null;
  }

  const bootstrapEmails = getBootstrapEmails();
  if (bootstrapEmails.has(normalized)) {
    const { data: inserted, error: insertError } = await db
      .from("admin_users")
      .insert({
        email: normalized,
        display_name: normalized.split("@")[0] ?? "Admin",
        role: "admin",
        is_active: true,
      })
      .select("*")
      .single();

    if (insertError) {
      console.error("[checkOnboardedAdmin] bootstrap insert error:", insertError);
      return null;
    }

    return inserted;
  }

  return null;
}

export interface AuthenticatedAdmin {
  user: User;
  admin: AdminUserRow;
}

export async function getCurrentAdmin(): Promise<AuthenticatedAdmin | null> {
  const supabase = await createSupabaseServerAuthClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return null;
  }

  const admin = await checkOnboardedAdmin(user.email);
  if (!admin) {
    return null;
  }

  return { user, admin };
}

export async function requireAdmin(): Promise<AuthenticatedAdmin> {
  const supabase = await createSupabaseServerAuthClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    redirect("/admin/login");
  }

  const admin = await checkOnboardedAdmin(user.email);
  if (!admin) {
    await supabase.auth.signOut();
    redirect("/admin/login?error=not_onboarded");
  }

  return { user, admin };
}
