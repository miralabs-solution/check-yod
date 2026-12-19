"use server";

import { redirect } from "next/navigation";
import { adminEmailSchema } from "@check-yod/core";
import { checkOnboardedAdmin } from "@/lib/auth";
import { getSiteBaseUrl } from "@/lib/site-url";
import { createSupabaseServerAuthClient } from "@/lib/supabase/server";

export interface AuthActionState {
  status: "idle" | "sent" | "error";
  message?: string;
  email?: string;
}

export async function requestAdminLoginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const rawEmail = String(formData.get("email") ?? "");
  const parsed = adminEmailSchema.safeParse(rawEmail);

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "รูปแบบอีเมลไม่ถูกต้อง",
    };
  }

  const email = parsed.data;

  // Check whether this email has been onboarded as an active admin
  const onboarded = await checkOnboardedAdmin(email);
  if (!onboarded) {
    return {
      status: "error",
      message:
        "อีเมลนี้ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบเจ้าหน้าที่ (ยังไม่ได้ Onboard) กรุณาติดต่อผู้ดูแลสมาคม",
    };
  }

  const supabase = await createSupabaseServerAuthClient();
  const baseUrl = await getSiteBaseUrl();

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${baseUrl}/auth/callback?next=/admin/events`,
    },
  });

  if (error) {
    return {
      status: "error",
      message: `ส่งลิงก์เข้าสู่ระบบไม่สำเร็จ: ${error.message}`,
    };
  }

  return {
    status: "sent",
    email,
    message: `ส่งลิงก์และรหัสยืนยันไปที่ ${email} แล้ว กรุณาตรวจสอบกล่องจดหมายของคุณ`,
  };
}

export async function verifyAdminOtpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const rawEmail = String(formData.get("email") ?? "");
  const token = String(formData.get("token") ?? "").trim();

  const parsed = adminEmailSchema.safeParse(rawEmail);
  if (!parsed.success || token.length < 6) {
    return {
      status: "error",
      email: rawEmail,
      message: "กรุณากรอกรหัสยืนยัน 6 หลักให้ครบถ้วน",
    };
  }

  const email = parsed.data;
  const onboarded = await checkOnboardedAdmin(email);
  if (!onboarded) {
    return {
      status: "error",
      message: "อีเมลนี้ยังไม่ได้รับสิทธิ์เจ้าหน้าที่",
    };
  }

  const supabase = await createSupabaseServerAuthClient();
  const { error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: "email",
  });

  if (error) {
    return {
      status: "error",
      email,
      message: "รหัสยืนยันไม่ถูกต้องหรือหมดอายุแล้ว กรุณาลองใหม่",
    };
  }

  redirect("/admin/events");
}

export async function signOutAdminAction() {
  const supabase = await createSupabaseServerAuthClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
