"use server";

import { revalidatePath } from "next/cache";
import {
  bulkGenerateTemplateItemsSchema,
  createEventGroupSchema,
  createEventSchema,
  createGroupTemplateItemSchema,
  createGroupTemplateSchema,
  generateEventSlug,
  normalizeGroupCode,
  onboardAdminSchema,
  submitHeadcountSchema,
  updateEventGroupSchema,
  updateEventSchema,
  updateGroupTemplateSchema,
} from "@check-yod/core";
import { requireAdmin } from "@/lib/auth";
import { getAdminDb } from "@/lib/supabase/admin";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

function makeUniqueCode(base: string, used: Set<string>): string {
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

export async function createEventAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();

  const parsed = createEventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    slug: formData.get("slug"),
    event_date: formData.get("event_date"),
    venue: formData.get("venue"),
    seats_per_table: formData.get("seats_per_table"),
    staff_contact: formData.get("staff_contact"),
    group_unit_label: formData.get("group_unit_label"),
    status: "open",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง",
    };
  }

  const groupSourceMode = String(formData.get("group_source_mode") ?? "template");
  const templateId = String(formData.get("template_id") ?? "").trim();
  const customGroupsText = String(formData.get("custom_groups_text") ?? "");

  const finalSlug =
    parsed.data.slug ?? generateEventSlug(parsed.data.title, parsed.data.event_date);

  const db = getAdminDb();

  // Prepare event groups before creating event so we fail fast on invalid input
  let groupsToInsert: Array<{
    code: string;
    label: string;
    sort_order: number;
    rep_name: string | null;
    rep_contact: string | null;
  }> = [];

  if (groupSourceMode === "custom") {
    const lines = customGroupsText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) {
      return {
        ok: false,
        error: "กรุณาระบุรายชื่อกลุ่มอย่างน้อย 1 กลุ่ม",
      };
    }

    const usedCodes = new Set<string>();
    groupsToInsert = lines.map((label, idx) => ({
      code: makeUniqueCode(normalizeGroupCode(label, `g${idx + 1}`), usedCodes),
      label: label.slice(0, 80),
      sort_order: idx + 1,
      rep_name: null,
      rep_contact: null,
    }));
  } else if (templateId) {
    const { data: tplItems, error: tplErr } = await db
      .from("group_template_items")
      .select("code, label, sort_order, rep_name, rep_contact")
      .eq("template_id", templateId)
      .order("sort_order", { ascending: true })
      .order("code", { ascending: true });

    if (tplErr) {
      return { ok: false, error: tplErr.message };
    }

    const usedCodes = new Set<string>();
    groupsToInsert = (tplItems ?? []).map((item, idx) => ({
      code: makeUniqueCode(item.code, usedCodes),
      label: item.label,
      sort_order: item.sort_order ?? idx + 1,
      rep_name: item.rep_name,
      rep_contact: item.rep_contact,
    }));
  }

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
      group_unit_label: parsed.data.group_unit_label,
      status: parsed.data.status,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: "ลิงก์ (Slug) นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่นหรือปล่อยว่างให้ระบบสร้างให้อัตโนมัติ",
      };
    }
    return { ok: false, error: error.message };
  }

  if (groupsToInsert.length > 0) {
    const { error: groupsErr } = await db.from("event_groups").insert(
      groupsToInsert.map((g) => ({
        event_id: data.id,
        code: g.code,
        label: g.label,
        sort_order: g.sort_order,
        rep_name: g.rep_name,
        rep_contact: g.rep_contact,
        is_active: true,
      }))
    );

    if (groupsErr) {
      return {
        ok: false,
        error: `สร้างงานแล้วแต่คัดลอกกลุ่มไม่สำเร็จ: ${groupsErr.message}`,
      };
    }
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
    group_unit_label: formData.get("group_unit_label"),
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
  eventGroupId: string;
  newTotal: number;
  note?: string;
}): Promise<ActionResult> {
  const { admin } = await requireAdmin();

  const parsed = submitHeadcountSchema.safeParse({
    eventId: input.eventId,
    eventGroupId: input.eventGroupId,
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
  const { error } = await db.rpc("submit_group_headcount_report", {
    p_event_id: parsed.data.eventId,
    p_event_group_id: parsed.data.eventGroupId,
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
        error: "สามารถย้อนกลับได้เฉพาะรายการล่าสุดของกลุ่มนั้นเท่านั้น",
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath(`/admin/events/${eventId}`);
  return { ok: true };
}

// ============================================================================
// Per-Event Group Management
// ============================================================================

export async function createEventGroupAction(input: {
  eventId: string;
  label: string;
  code?: string;
  repName?: string;
  repContact?: string;
}): Promise<ActionResult> {
  await requireAdmin();

  const parsed = createEventGroupSchema.safeParse({
    eventId: input.eventId,
    label: input.label,
    code: input.code,
    rep_name: input.repName,
    rep_contact: input.repContact,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลกลุ่มไม่ถูกต้อง",
    };
  }

  const db = getAdminDb();
  const { data: existing } = await db
    .from("event_groups")
    .select("code, sort_order")
    .eq("event_id", parsed.data.eventId);

  const usedCodes = new Set((existing ?? []).map((e) => e.code));
  const maxOrder = (existing ?? []).reduce((max, e) => Math.max(max, e.sort_order), 0);
  const baseCode = parsed.data.code ?? normalizeGroupCode(parsed.data.label, `g${maxOrder + 1}`);
  const finalCode = makeUniqueCode(baseCode, usedCodes);

  const { error } = await db.from("event_groups").insert({
    event_id: parsed.data.eventId,
    code: finalCode,
    label: parsed.data.label,
    sort_order: maxOrder + 1,
    rep_name: parsed.data.rep_name,
    rep_contact: parsed.data.rep_contact,
    is_active: true,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/admin/events/${parsed.data.eventId}`);
  return { ok: true };
}

export async function updateEventGroupAction(input: {
  id: string;
  eventId: string;
  label?: string;
  repName?: string;
  repContact?: string;
  isActive?: boolean;
}): Promise<ActionResult> {
  await requireAdmin();

  const parsed = updateEventGroupSchema.safeParse({
    id: input.id,
    eventId: input.eventId,
    label: input.label,
    rep_name: input.repName,
    rep_contact: input.repContact,
    is_active: input.isActive,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลกลุ่มไม่ถูกต้อง",
    };
  }

  const updatePayload: {
    label?: string;
    rep_name?: string | null;
    rep_contact?: string | null;
    is_active?: boolean;
  } = {};
  if (parsed.data.label !== undefined) updatePayload.label = parsed.data.label;
  if (input.repName !== undefined) updatePayload.rep_name = parsed.data.rep_name;
  if (input.repContact !== undefined) updatePayload.rep_contact = parsed.data.rep_contact;
  if (parsed.data.is_active !== undefined) updatePayload.is_active = parsed.data.is_active;

  const db = getAdminDb();
  const { error } = await db
    .from("event_groups")
    .update(updatePayload)
    .eq("id", parsed.data.id)
    .eq("event_id", parsed.data.eventId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/admin/events/${parsed.data.eventId}`);
  return { ok: true };
}

// ============================================================================
// Global Group Templates Management (/admin/groups)
// ============================================================================

export async function createGroupTemplateAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();

  const parsed = createGroupTemplateSchema.safeParse({
    name: formData.get("name"),
    unit_label: formData.get("unit_label"),
    description: formData.get("description"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลชุดกลุ่มไม่ถูกต้อง",
    };
  }

  const db = getAdminDb();
  const { data, error } = await db
    .from("group_templates")
    .insert({
      name: parsed.data.name,
      unit_label: parsed.data.unit_label,
      description: parsed.data.description,
    })
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/groups");
  revalidatePath("/admin/events");
  return { ok: true, data: { id: data.id } };
}

export async function updateGroupTemplateAction(
  formData: FormData
): Promise<ActionResult> {
  await requireAdmin();

  const parsed = updateGroupTemplateSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    unit_label: formData.get("unit_label"),
    description: formData.get("description"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลชุดกลุ่มไม่ถูกต้อง",
    };
  }

  const { id, ...fields } = parsed.data;
  const db = getAdminDb();
  const { error } = await db.from("group_templates").update(fields).eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/groups");
  revalidatePath("/admin/events");
  return { ok: true };
}

export async function deleteGroupTemplateAction(
  templateId: string
): Promise<ActionResult> {
  await requireAdmin();

  const db = getAdminDb();
  const { error } = await db.from("group_templates").delete().eq("id", templateId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/groups");
  revalidatePath("/admin/events");
  return { ok: true };
}

export async function addGroupTemplateItemAction(input: {
  templateId: string;
  label: string;
  code?: string;
  repName?: string;
  repContact?: string;
}): Promise<ActionResult> {
  await requireAdmin();

  const parsed = createGroupTemplateItemSchema.safeParse({
    templateId: input.templateId,
    label: input.label,
    code: input.code,
    rep_name: input.repName,
    rep_contact: input.repContact,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลรายการกลุ่มไม่ถูกต้อง",
    };
  }

  const db = getAdminDb();
  const { data: existing } = await db
    .from("group_template_items")
    .select("code, sort_order")
    .eq("template_id", parsed.data.templateId);

  const usedCodes = new Set((existing ?? []).map((e) => e.code));
  const maxOrder = (existing ?? []).reduce((max, e) => Math.max(max, e.sort_order), 0);
  const baseCode = parsed.data.code ?? normalizeGroupCode(parsed.data.label, `g${maxOrder + 1}`);
  const finalCode = makeUniqueCode(baseCode, usedCodes);

  const { error } = await db.from("group_template_items").insert({
    template_id: parsed.data.templateId,
    code: finalCode,
    label: parsed.data.label,
    sort_order: maxOrder + 1,
    rep_name: parsed.data.rep_name,
    rep_contact: parsed.data.rep_contact,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/groups");
  revalidatePath("/admin/events");
  return { ok: true };
}

export async function updateGroupTemplateItemAction(input: {
  id: string;
  label: string;
  repName?: string;
  repContact?: string;
}): Promise<ActionResult> {
  await requireAdmin();

  const cleanLabel = input.label.trim();
  if (!cleanLabel) {
    return { ok: false, error: "กรุณาระบุชื่อกลุ่ม" };
  }

  const db = getAdminDb();
  const { error } = await db
    .from("group_template_items")
    .update({
      label: cleanLabel.slice(0, 80),
      rep_name: input.repName?.trim() ? input.repName.trim().slice(0, 120) : null,
      rep_contact: input.repContact?.trim() ? input.repContact.trim().slice(0, 120) : null,
    })
    .eq("id", input.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/groups");
  return { ok: true };
}

export async function deleteGroupTemplateItemAction(
  itemId: string
): Promise<ActionResult> {
  await requireAdmin();

  const db = getAdminDb();
  const { error } = await db.from("group_template_items").delete().eq("id", itemId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/groups");
  revalidatePath("/admin/events");
  return { ok: true };
}

export async function bulkGenerateTemplateItemsAction(input: {
  templateId: string;
  prefix: string;
  start: number;
  end: number;
}): Promise<ActionResult<{ added: number }>> {
  await requireAdmin();

  const parsed = bulkGenerateTemplateItemsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ช่วงตัวเลขไม่ถูกต้อง",
    };
  }

  const { templateId, prefix, start, end } = parsed.data;
  if (end < start) {
    return { ok: false, error: "เลขสิ้นสุดต้องมากกว่าหรือเท่ากับเลขเริ่มต้น" };
  }
  if (end - start + 1 > 200) {
    return { ok: false, error: "สร้างได้สูงสุดครั้งละ 200 รายการ" };
  }

  const db = getAdminDb();
  const { data: existing } = await db
    .from("group_template_items")
    .select("code, sort_order")
    .eq("template_id", templateId);

  const usedCodes = new Set((existing ?? []).map((e) => e.code));
  let nextOrder = (existing ?? []).reduce((max, e) => Math.max(max, e.sort_order), 0);

  const rows: Array<{
    template_id: string;
    code: string;
    label: string;
    sort_order: number;
  }> = [];

  for (let n = start; n <= end; n += 1) {
    const code = String(n);
    if (usedCodes.has(code)) continue;
    usedCodes.add(code);
    nextOrder += 1;
    rows.push({
      template_id: templateId,
      code,
      label: `${prefix}${n}`.trim(),
      sort_order: nextOrder,
    });
  }

  if (rows.length === 0) {
    return { ok: false, error: "เลขในช่วงนี้มีอยู่ในชุดกลุ่มแล้วทั้งหมด" };
  }

  const { error } = await db.from("group_template_items").insert(rows);
  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/groups");
  revalidatePath("/admin/events");
  return { ok: true, data: { added: rows.length } };
}

// ============================================================================
// Admin Staff Onboarding
// ============================================================================

export async function onboardAdminUserAction(
  formData: FormData
): Promise<ActionResult> {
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
