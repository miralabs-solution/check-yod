import { formatEventDate } from "./event-utils";
import { calculateEventTableSummary } from "./table-calc";

export interface EventMessageInfo {
  slug: string;
  title: string;
  description?: string | null;
  event_date: string;
  venue: string;
  seats_per_table?: number;
  staff_contact?: string | null;
  group_unit_label?: string | null;
}

export interface GroupSummaryForMessage {
  code: string;
  label: string;
  sort_order: number;
  current_headcount: number;
  latest_note?: string | null;
}

export interface GroupFollowUpTarget {
  code: string;
  label: string;
  rep_name?: string | null;
}

function getUnitLabel(event: EventMessageInfo): string {
  const unit = event.group_unit_label?.trim();
  return unit && unit.length > 0 ? unit : "กลุ่ม";
}

function buildEventUrl(baseUrl: string, slug: string, groupCode?: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const path = `${normalizedBase}/e/${encodeURIComponent(slug)}`;
  if (groupCode) {
    return `${path}?group=${encodeURIComponent(groupCode)}`;
  }
  return path;
}

function formatThaiTimestamp(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) {
    return String(date);
  }
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/**
 * Template 1: เปิดรับยอด (Announcement — headcount focus)
 */
export function formatAnnouncementMessage(
  event: EventMessageInfo,
  baseUrl: string
): string {
  const url = buildEventUrl(baseUrl, event.slug);
  const displayDate = formatEventDate(event.event_date);
  const unit = getUnitLabel(event);

  const lines = [
    `📢 ขอเชิญร่วมแจ้งยอดจำนวนผู้เข้าร่วมงาน`,
    `🎉 ${event.title}`,
    `📅 วัน-เวลา: ${displayDate}`,
    `📍 สถานที่: ${event.venue}`,
  ];

  if (event.description) {
    lines.push(``, event.description);
  }

  lines.push(
    ``,
    `เพื่อความสะดวกในการเช็กยอดผู้เข้าร่วมงาน ไม่ต้องคัดลอกข้อความต่อท้ายในกลุ่มแล้วครับ`,
    `สามารถกดลิงก์ด้านล่างเพื่อแจ้งจำนวนคนของ${unit}ท่านได้เลย (ไม่ต้องสมัครสมาชิก/ไม่ต้องใส่รหัสผ่าน):`,
    `👉 ${url}`
  );

  if (event.staff_contact) {
    lines.push(
      ``,
      `หากท่านใดไม่สะดวกกดลิงก์ สามารถโทรหรือทักแจ้งเจ้าหน้าที่ได้โดยตรงที่:`,
      `☎️ ${event.staff_contact}`
    );
  }

  return lines.join("\n");
}

/**
 * Template 2: ทักตามตัวแทนกลุ่ม (Follow-up with ?group=<code>)
 */
export function formatFollowUpMessage(
  event: EventMessageInfo,
  group: GroupFollowUpTarget,
  baseUrl: string
): string {
  const url = buildEventUrl(baseUrl, event.slug, group.code);
  const displayDate = formatEventDate(event.event_date);
  const unit = getUnitLabel(event);
  const greeting = group.rep_name
    ? `สวัสดีครับคุณ${group.rep_name} (ตัวแทน${group.label})`
    : `สวัสดีครับ ตัวแทน${group.label}`;

  const lines = [
    `${greeting} 🙏`,
    `ขออนุญาตสอบถามยอดผู้เข้าร่วมงาน "${event.title}"`,
    `📅 ${displayDate} | 📍 ${event.venue}`,
    ``,
    `รบกวนกดลิงก์ด้านล่างเพื่อแจ้งยอดของ ${group.label} ได้เลยครับ (ล็อก${unit}ไว้ให้แล้ว กรอกแค่ตัวเลขได้เลย):`,
    `👉 ${url}`,
    ``,
    `หรือแจ้งจำนวนกลับมาทางแชทนี้ได้เลยครับ เดี๋ยวเจ้าหน้าที่บันทึกให้ครับ`,
  ];

  if (event.staff_contact) {
    lines.push(`☎️ ติดต่อเจ้าหน้าที่: ${event.staff_contact}`);
  }

  return lines.join("\n");
}

/**
 * Template 3: สรุปยอดผู้เข้าร่วม Real-time (Summary — headcount focus)
 */
export function formatSummaryMessage(
  event: EventMessageInfo,
  groupSummaries: GroupSummaryForMessage[],
  baseUrl: string,
  updatedAt: Date | string = new Date()
): string {
  const url = buildEventUrl(baseUrl, event.slug);
  const unit = getUnitLabel(event);
  const sorted = [...groupSummaries].sort(
    (a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label, "th")
  );
  const active = sorted.filter((g) => g.current_headcount > 0);
  const summary = calculateEventTableSummary(
    sorted.map((g) => g.current_headcount),
    event.seats_per_table ?? 10
  );

  const lines: string[] = [
    `📊 สรุปยอดผู้เข้าร่วมงาน: ${event.title}`,
    `🕒 อัปเดตเมื่อ: ${formatThaiTimestamp(updatedAt)} น.`,
    `👥 รวมผู้เข้าร่วมทั้งหมด: ${summary.totalHeadcount.toLocaleString("th-TH")} คน`,
    `📌 แจ้งยอดแล้ว: ${summary.respondedGroups} / ${summary.totalGroups} ${unit}`,
    ``,
  ];

  if (active.length === 0) {
    lines.push(`ยังไม่มี${unit}ใดแจ้งยอดเข้ามาครับ`);
  } else {
    lines.push(`รายละเอียด${unit}ที่แจ้งยอดแล้ว:`);
    for (const grp of active) {
      lines.push(`• ${grp.label}: ${grp.current_headcount.toLocaleString("th-TH")} คน`);
    }
  }

  lines.push(``);
  lines.push(`แจ้งเพิ่มหรือแก้ไขยอดได้ที่: ${url}`);

  return lines.join("\n");
}
