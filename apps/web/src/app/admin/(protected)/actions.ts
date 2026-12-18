"use server";

import { revalidatePath } from "next/cache";
import {
  createEventSchema,
  generateEventSlug,
  onboardAdminSchema,
  submitHeadcountSchema,
  updateEventSchema,
  updateGenerationRepSchema,
} from "@nab-toh/core";
import { requireAdmin } from "@/lib/auth";
import { getAdminDb } from "@/lib/supabase/admin";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function createEventAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();

  const parsed = createEventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    slug: formData.get("slug"),
    event_date: formData.get("event_date"),
    venue: formData.get("venue"),
    seats_per_table: formData.get("seats_per_table"),
    staff_contact: formData.get("staff_contact"),
    status: "open",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง",
    };
  }

  const finalSlug =
    parsed.data.slug ?? generateEventSlug(parsed.data.title, parsed.data.event_date);

  const db = getAdminDb();
  const { data, error } = await db
    .from("events")
    .insert({
      title: parsed.data.title,
      description: parsed.data.description,
      slug: finalSlug,
      event_date: parsed.data.event_date,
      venue: parsed.data.venue,
      seats_per_table: parsed.data.seats_per_table,
      staff_contact: parsed.data.staff_contact,
      status: parsed.data.status,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "ลิงก์ (Slug) นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่นหรือปล่อยว่างให้ระบบสร้างให้อัตโนมัติ" };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/events");
  revalidatePath("/");
  return { ok: true, data: { id: data.id } };
}

export async function updateEventAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();

  const parsed = updateEventSchema.safeParse({
    id: formData.get("id"),
    title: formData.get("title"),
    description: formData.get("description"),
    slug: formData.get("slug"),
    event_date: formData.get("event_date"),
    venue: formData.get("venue"),
    seats_per_table: formData.get("seats_per_table"),
    staff_contact: formData.get("staff_contact"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง",
    };
  }

  const { id, slug, ...fields } = parsed.data;
  const updatePayload = {
    ...fields,
    ...(slug ? { slug } : {}),
  };

  const db = getAdminDb();
  const { error } = await db.from("events").update(updatePayload).eq("id", id);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "ลิงก์ (Slug) นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น" };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/events");
  revalidatePath(`/admin/events/${id}`);
  revalidatePath("/");
  return { ok: true };
}

export async function toggleEventStatusAction(
  eventId: string,
  nextStatus: "open" | "closed"
): Promise<ActionResult> {
  await requireAdmin();

  const db = getAdminDb();
  const { error } = await db
    .from("events")
    .update({ status: nextStatus })
    .eq("id", eventId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/events");
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/");
  return { ok: true };
}

export async function staffQuickEditHeadcountAction(input: {
  eventId: string;
  generationId: number;
  newTotal: number;
  note?: string;
}): Promise<ActionResult> {
  const { admin } = await requireAdmin();

  const parsed = submitHeadcountSchema.safeParse({
    eventId: input.eventId,
    generationId: input.generationId,
    actionType: "set_total",
    amount: input.newTotal,
    note: input.note,
    reporterName: admin.display_name ?? admin.email,
    source: "staff",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "จำนวนคนไม่ถูกต้อง",
    };
  }

  const db = getAdminDb();
  const { error } = await db.rpc("submit_headcount_report", {
    p_event_id: parsed.data.eventId,
    p_generation_id: parsed.data.generationId,
    p_action_type: "set_total",
    p_amount: parsed.data.amount,
    p_note: parsed.data.note,
    p_reporter_name: parsed.data.reporterName,
    p_reporter_phone: null,
    p_source: "staff",
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/admin/events/${input.eventId}`);
  return { ok: true };
}

export async function revertReportAction(
  eventId: string,
  reportId: string
): Promise<ActionResult> {
  const { admin } = await requireAdmin();

  const db = getAdminDb();
  const { error } = await db.rpc("revert_headcount_report", {
    p_report_id: reportId,
    p_staff_name: admin.display_name ?? admin.email,
  });

  if (error) {
    if (error.message.includes("NOT_LATEST_REPORT")) {
      return {
        ok: false,
        error: "สามารถย้อนกลับได้เฉพาะรายการล่าสุดของรุ่นนั้นเท่านั้น",
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath(`/admin/events/${eventId}`);
  return { ok: true };
}

export async function updateGenerationRepAction(input: {
  eventId: string;
  generationId: number;
  repName: string;
  repContact: string;
}): Promise<ActionResult> {
  await requireAdmin();

  const parsed = updateGenerationRepSchema.safeParse({
    id: input.generationId,
    rep_name: input.repName,
    rep_contact: input.repContact,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลตัวแทนรุ่นไม่ถูกต้อง",
    };
  }

  const db = getAdminDb();
  const { error } = await db
    .from("generations")
    .update({
      rep_name: parsed.data.rep_name,
      rep_contact: parsed.data.rep_contact,
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/admin/events/${input.eventId}`);
  return { ok: true };
}

export async function onboardAdminUserAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();

  const parsed = onboardAdminSchema.safeParse({
    email: formData.get("email"),
    display_name: formData.get("display_name"),
    role: formData.get("role") || "staff",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง",
    };
  }

  const db = getAdminDb();
  const { error } = await db.from("admin_users").upsert(
    {
      email: parsed.data.email,
      display_name: parsed.data.display_name,
      role: parsed.data.role,
      is_active: true,
    },
    { onConflict: "email" }
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/staff");
  return { ok: true };
}

export async function toggleAdminActiveAction(
  adminId: string,
  nextActive: boolean
): Promise<ActionResult> {
  const { admin } = await requireAdmin();

  if (admin.id === adminId && !nextActive) {
    return { ok: false, error: "ไม่สามารถปิดสิทธิ์บัญชีของตัวเองได้" };
  }

  const db = getAdminDb();
  const { error } = await db
    .from("admin_users")
    .update({ is_active: nextActive })
    .eq("id", adminId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/staff");
  return { ok: true };
}
