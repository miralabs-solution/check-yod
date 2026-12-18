import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerAuthClient } from "@/lib/supabase/server";
import { checkOnboardedAdmin } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/admin/events";

  const supabase = await createSupabaseServerAuthClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(`${origin}/admin/login?error=auth_failed`);
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (error) {
      return NextResponse.redirect(`${origin}/admin/login?error=auth_failed`);
    }
  } else {
    return NextResponse.redirect(`${origin}/admin/login?error=missing_token`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return NextResponse.redirect(`${origin}/admin/login?error=auth_failed`);
  }

  const admin = await checkOnboardedAdmin(user.email);
  if (!admin) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/admin/login?error=not_onboarded`);
  }

  const safeNext = next.startsWith("/admin") ? next : "/admin/events";
  return NextResponse.redirect(`${origin}${safeNext}`);
}
