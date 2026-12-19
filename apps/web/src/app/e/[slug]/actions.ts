"use server";

import { revalidatePath } from "next/cache";
import { submitFeedbackSchema, submitHeadcountSchema } from "@check-yod/core";
import { getAdminDb } from "@/lib/supabase/admin";

export interface PublicHeadcountResult {
  ok: boolean;
  error?: string;
  resultingTotal?: number;
  delta?: number;
  eventGroupId?: string;
}

export async function submitPublicHeadcountAction(input: {
  eventId: string;
  eventSlug: string;
  eventGroupId: string;
  actionType: "add" | "set_total";
  amount: number;
  note?: string;
  reporterName?: string;
  reporterPhone?: string;
}): Promise<PublicHeadcountResult> {
  const parsed = submitHeadcountSchema.safeParse({
    eventId: input.eventId,
    eventGroupId: input.eventGroupId,
    actionType: input.actionType,
    amount: input.amount,
    note: input.note,
    reporterName: input.reporterName,
    reporterPhone: input.reporterPhone,
    source: "public",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "ข้อมูลที่กรอกไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
    };
  }

  if (parsed.data.actionType === "add" && parsed.data.amount === 0) {
    return {
      ok: false,
      error: "กรุณาระบุจำนวนคนที่จะเพิ่มอย่างน้อย 1 คน",
    };
  }

  const db = getAdminDb();
  const { data, error } = await db.rpc("submit_group_headcount_report", {
    p_event_id: parsed.data.eventId,
    p_event_group_id: parsed.data.eventGroupId,
    p_action_type: parsed.data.actionType,
    p_amount: parsed.data.amount,
    p_note: parsed.data.note,
    p_reporter_name: parsed.data.reporterName,
    p_reporter_phone: parsed.data.reporterPhone,
    p_source: "public",
  });

  if (error) {
    if (error.message.includes("EVENT_CLOSED")) {
      return {
        ok: false,
        error: "ปิดรับแจ้งยอดออนไลน์แล้ว กรุณาติดต่อเจ้าหน้าที่โดยตรง",
      };
    }
    if (
      error.message.includes("GROUP_NOT_FOUND") ||
      error.message.includes("GROUP_INACTIVE")
    ) {
      return {
        ok: false,
        error: "ไม่พบกลุ่มที่ระบุ หรือกลุ่มนี้ปิดรับยอดแล้ว กรุณาเลือกกลุ่มใหม่",
      };
    }
    return {
      ok: false,
      error: "ไม่สามารถบันทึกข้อมูลได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง",
    };
  }

  revalidatePath(`/e/${input.eventSlug}`);
  revalidatePath(`/admin/events/${input.eventId}`);

  return {
    ok: true,
    resultingTotal: data.resulting_total,
    delta: data.delta,
    eventGroupId: data.event_group_id,
  };
}

export async function submitPublicFeedbackAction(input: {
  eventId: string;
  rating: "easy" | "ok" | "hard";
  comment?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const parsed = submitFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };
  }

  const db = getAdminDb();
  const { error } = await db.from("feedbacks").insert({
    event_id: parsed.data.eventId,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
  });

  if (error) {
    return { ok: false, error: "ส่งข้อเสนอแนะไม่สำเร็จ" };
  }

  return { ok: true };
}
