import { z } from "zod";

export const eventStatusSchema = z.enum(["open", "closed"]);
export type EventStatus = z.infer<typeof eventStatusSchema>;

export const reportActionTypeSchema = z.enum(["add", "set_total", "revert"]);
export type ReportActionType = z.infer<typeof reportActionTypeSchema>;

export const reportSourceSchema = z.enum(["public", "staff"]);
export type ReportSource = z.infer<typeof reportSourceSchema>;

export const feedbackRatingSchema = z.enum(["easy", "ok", "hard"]);
export type FeedbackRating = z.infer<typeof feedbackRatingSchema>;

export const adminRoleSchema = z.enum(["admin", "staff"]);
export type AdminRole = z.infer<typeof adminRoleSchema>;

export const eventSlugSchema = z
  .string()
  .trim()
  .min(2, "Slug ต้องมีอย่างน้อย 2 ตัวอักษร")
  .max(80, "Slug ยาวเกินไป")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug ใช้ได้เฉพาะตัวพิมพ์เล็ก ตัวเลข และขีดกลาง (-)");

export const groupCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "รหัสกลุ่มต้องมีอย่างน้อย 1 ตัวอักษร")
  .max(60, "รหัสกลุ่มยาวเกินไป")
  .regex(
    /^[a-z0-9ก-๙]+(?:-[a-z0-9ก-๙]+)*$/,
    "รหัสกลุ่มใช้ได้เฉพาะตัวอักษร ตัวเลข และขีดกลาง (-)"
  );

export function normalizeGroupCode(raw: string, fallback = "group"): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return cleaned.length > 0 ? cleaned : fallback;
}

export const createEventSchema = z.object({
  title: z.string().trim().min(1, "กรุณาระบุชื่องาน").max(200),
  description: z
    .string()
    .trim()
    .max(2000, "รายละเอียดงานยาวเกินไป")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .pipe(eventSlugSchema.optional()),
  event_date: z.string().trim().min(1, "กรุณาระบุวัน-เวลาจัดงาน").max(120),
  venue: z.string().trim().min(1, "กรุณาระบุสถานที่จัดงาน").max(200),
  seats_per_table: z
    .preprocess(
      (v) => (v === "" || v === null || v === undefined ? 10 : v),
      z.coerce
        .number()
        .int("จำนวนที่นั่งต่อโต๊ะต้องเป็นจำนวนเต็ม")
        .min(1, "จำนวนที่นั่งต่อโต๊ะต้องอย่างน้อย 1")
        .max(50, "จำนวนที่นั่งต่อโต๊ะไม่ควรเกิน 50")
    )
    .default(10),
  staff_contact: z
    .string()
    .trim()
    .max(200, "ช่องทางติดต่อเจ้าหน้าที่ยาวเกินไป")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  group_unit_label: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim().length === 0 ? "กลุ่ม" : v),
      z.string().trim().min(1, "กรุณาระบุคำเรียกหน่วยกลุ่ม").max(30, "คำเรียกหน่วยยาวเกินไป")
    )
    .default("กลุ่ม"),
  status: eventStatusSchema.default("open"),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = createEventSchema.partial().extend({
  id: z.string().uuid(),
});

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const submitHeadcountSchema = z.object({
  eventId: z.string().uuid("ไม่พบรหัสงาน"),
  eventGroupId: z.string().uuid("ไม่พบรหัสกลุ่ม"),
  actionType: z.enum(["add", "set_total"]),
  amount: z.coerce
    .number()
    .int("จำนวนคนต้องเป็นจำนวนเต็ม")
    .min(0, "จำนวนคนห้ามติดลบ")
    .max(5000, "จำนวนคนสูงเกินไป กรุณาตรวจสอบ"),
  note: z
    .string()
    .trim()
    .max(500, "หมายเหตุยาวเกินไป")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  reporterName: z
    .string()
    .trim()
    .max(120, "ชื่อผู้แจ้งยาวเกินไป")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  reporterPhone: z
    .string()
    .trim()
    .max(40, "เบอร์ติดต่อยาวเกินไป")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  source: reportSourceSchema.default("public"),
});

export type SubmitHeadcountInput = z.infer<typeof submitHeadcountSchema>;

export const submitFeedbackSchema = z.object({
  eventId: z.string().uuid(),
  rating: feedbackRatingSchema,
  comment: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type SubmitFeedbackInput = z.infer<typeof submitFeedbackSchema>;

// Group Template Schemas
export const createGroupTemplateSchema = z.object({
  name: z.string().trim().min(1, "กรุณาระบุชื่อชุดกลุ่ม").max(120),
  unit_label: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim().length === 0 ? "กลุ่ม" : v),
      z.string().trim().min(1).max(30)
    )
    .default("กลุ่ม"),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type CreateGroupTemplateInput = z.infer<typeof createGroupTemplateSchema>;

export const updateGroupTemplateSchema = createGroupTemplateSchema.partial().extend({
  id: z.string().uuid(),
});

export const createGroupTemplateItemSchema = z.object({
  templateId: z.string().uuid(),
  label: z.string().trim().min(1, "กรุณาระบุชื่อกลุ่ม").max(80),
  code: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? normalizeGroupCode(v) : undefined)),
  rep_name: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  rep_contact: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const bulkGenerateTemplateItemsSchema = z.object({
  templateId: z.string().uuid(),
  prefix: z.string().max(30).default("รุ่น "),
  start: z.coerce.number().int().min(1).max(999),
  end: z.coerce.number().int().min(1).max(999),
});

// Per-Event Group Schemas
export const createEventGroupSchema = z.object({
  eventId: z.string().uuid(),
  label: z.string().trim().min(1, "กรุณาระบุชื่อกลุ่ม").max(80),
  code: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? normalizeGroupCode(v) : undefined)),
  rep_name: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  rep_contact: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateEventGroupSchema = z.object({
  id: z.string().uuid(),
  eventId: z.string().uuid(),
  label: z.string().trim().min(1, "กรุณาระบุชื่อกลุ่ม").max(80).optional(),
  rep_name: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  rep_contact: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  is_active: z.boolean().optional(),
});

export const adminEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("รูปแบบอีเมลไม่ถูกต้อง");

export const onboardAdminSchema = z.object({
  email: adminEmailSchema,
  display_name: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  role: adminRoleSchema.default("staff"),
});

export type OnboardAdminInput = z.infer<typeof onboardAdminSchema>;
