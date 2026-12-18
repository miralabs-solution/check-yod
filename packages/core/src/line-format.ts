import { formatEventDate } from "./event-utils";
import { calculateEventTableSummary, calculateTables } from "./table-calc";

export interface EventMessageInfo {
  slug: string;
  title: string;
  description?: string | null;
  event_date: string;
  venue: string;
  seats_per_table: number;
  staff_contact?: string | null;
}

export interface GenerationSummaryForMessage {
  generation_id: number;
  label: string;
  current_headcount: number;
  latest_note?: string | null;
}

function buildEventUrl(baseUrl: string, slug: string, generationId?: number): string {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const path = `${normalizedBase}/e/${encodeURIComponent(slug)}`;
  if (generationId !== undefined) {
    return `${path}?gen=${generationId}`;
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
 * Template 1: เปิดรับยอด (Announcement)
 */
export function formatAnnouncementMessage(
  event: EventMessageInfo,
  baseUrl: string
): string {
  const url = buildEventUrl(baseUrl, event.slug);
  const displayDate = formatEventDate(event.event_date);

  const lines = [
    `📢 ขอเชิญร่วมแจ้งยอดจำนวนผู้เข้าร่วมงาน`,
    `🎉 ${event.title}`,
    `📅 วัน-เวลา: ${displayDate}`,
    `📍 สถานที่: ${event.venue}`,
    `🍽️ จัดโต๊ะละ ${event.seats_per_table} ท่าน`,
  ];

  if (event.description) {
    lines.push(``, event.description);
  }

  lines.push(
    ``,
    `เพื่อความสะดวกในการจัดเตรียมโต๊ะ ไม่ต้องคัดลอกข้อความต่อท้ายในกลุ่มแล้วครับ`,
    `สามารถกดลิงก์ด้านล่างเพื่อแจ้งยอดรุ่นของท่านได้เลย (ไม่ต้องสมัครสมาชิก/ไม่ต้องใส่รหัสผ่าน):`,
    `👉 ${url}`
  );

  if (event.staff_contact) {
    lines.push(
      ``,
      `หากรุ่นพี่ท่านใดไม่สะดวกกดลิงก์ สามารถโทรหรือทักแจ้งเจ้าหน้าที่ได้โดยตรงที่:`,
      `☎️ ${event.staff_contact}`
    );
  }

  return lines.join("\n");
}

/**
 * Template 2: ทักตามตัวแทนรุ่น (Follow-up with ?gen=XX)
 */
export function formatFollowUpMessage(
  event: EventMessageInfo,
  generationId: number,
  baseUrl: string,
  repName?: string | null
): string {
  const url = buildEventUrl(baseUrl, event.slug, generationId);
  const displayDate = formatEventDate(event.event_date);
  const greeting = repName
    ? `สวัสดีครับคุณ${repName} (ตัวแทนรุ่น ${generationId})`
    : `สวัสดีครับ ตัวแทนรุ่น ${generationId}`;

  const lines = [
    `${greeting} 🙏`,
    `ขออนุญาตสอบถามยอดผู้เข้าร่วมงาน "${event.title}"`,
    `📅 ${displayDate} | 📍 ${event.venue}`,
    ``,
    `รบกวนกดลิงก์ด้านล่างเพื่อแจ้งยอดของรุ่น ${generationId} ได้เลยครับ (ล็อกรุ่นไว้ให้แล้ว กรอกแค่ตัวเลขได้เลย):`,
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
 * Template 3: สรุปยอด Real-time (Summary)
 */
export function formatSummaryMessage(
  event: EventMessageInfo,
  generationSummaries: GenerationSummaryForMessage[],
  baseUrl: string,
  updatedAt: Date | string = new Date()
): string {
  const url = buildEventUrl(baseUrl, event.slug);
  const sorted = [...generationSummaries].sort((a, b) => a.generation_id - b.generation_id);
  const active = sorted.filter((g) => g.current_headcount > 0);
  const summary = calculateEventTableSummary(
    sorted.map((g) => g.current_headcount),
    event.seats_per_table
  );

  const lines: string[] = [
    `📊 สรุปยอดผู้เข้าร่วมงาน: ${event.title}`,
    `🕒 อัปเดตเมื่อ: ${formatThaiTimestamp(updatedAt)} น.`,
    `👥 รวมทั้งหมด: ${summary.totalHeadcount.toLocaleString("th-TH")} คน`,
    `🪑 ประมาณการโต๊ะ (${event.seats_per_table} คน/โต๊ะ): ${summary.dedicatedFullTables} โต๊ะเต็ม` +
      (summary.totalRemainderSeats > 0
        ? ` + เศษรวม ${summary.totalRemainderSeats} คน (ประมาณ ${summary.combinedTablesCeil}–${summary.perGenerationTablesCeil} โต๊ะ)`
        : ` (${summary.combinedTablesCeil} โต๊ะ)`),
    `📌 แจ้งยอดแล้ว: ${summary.respondedGenerations} / ${summary.totalGenerations} รุ่น`,
    ``,
  ];

  if (active.length === 0) {
    lines.push(`ยังไม่มีรุ่นใดแจ้งยอดเข้ามาครับ`);
  } else {
    lines.push(`รายละเอียดรุ่นที่แจ้งยอดแล้ว:`);
    for (const gen of active) {
      const calc = calculateTables(gen.current_headcount, event.seats_per_table);
      lines.push(`• ${gen.label}: ${gen.current_headcount} คน (${calc.displayText})`);
    }
  }

  lines.push(``);
  lines.push(`แจ้งเพิ่มหรือแก้ไขยอดได้ที่: ${url}`);

  return lines.join("\n");
}
