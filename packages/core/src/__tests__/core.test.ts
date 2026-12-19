import { describe, expect, it } from "vitest";
import {
  calculateEventTableSummary,
  calculateTables,
  createEventSchema,
  formatAnnouncementMessage,
  formatFollowUpMessage,
  formatSummaryMessage,
  normalizeGroupCode,
  submitHeadcountSchema,
} from "../index";

describe("calculateTables", () => {
  it("handles zero headcount", () => {
    expect(calculateTables(0, 10)).toEqual({
      fullTables: 0,
      remainder: 0,
      totalTablesCeil: 0,
      displayText: "ยังไม่มีผู้แจ้ง",
    });
  });

  it("handles exact multiples of seatsPerTable", () => {
    expect(calculateTables(20, 10)).toEqual({
      fullTables: 2,
      remainder: 0,
      totalTablesCeil: 2,
      displayText: "2 โต๊ะ",
    });
  });

  it("handles full tables plus remainder", () => {
    expect(calculateTables(12, 10)).toEqual({
      fullTables: 1,
      remainder: 2,
      totalTablesCeil: 2,
      displayText: "1 โต๊ะ + เศษ 2",
    });
  });

  it("handles less than one full table", () => {
    expect(calculateTables(4, 10)).toEqual({
      fullTables: 0,
      remainder: 4,
      totalTablesCeil: 1,
      displayText: "เศษ 4 คน",
    });
  });

  it("supports custom seatsPerTable", () => {
    expect(calculateTables(19, 8)).toEqual({
      fullTables: 2,
      remainder: 3,
      totalTablesCeil: 3,
      displayText: "2 โต๊ะ + เศษ 3",
    });
  });
});

describe("calculateEventTableSummary", () => {
  it("summarizes across groups accurately", () => {
    const summary = calculateEventTableSummary([12, 0, 10, 4, 0], 10);
    expect(summary).toEqual({
      totalHeadcount: 26,
      respondedGroups: 3,
      totalGroups: 5,
      combinedTablesCeil: 3,
      dedicatedFullTables: 2,
      totalRemainderSeats: 6,
      perGroupTablesCeil: 4,
      estimatedTables: 3,
    });
  });
});

describe("LINE message formatters", () => {
  const sampleEvent = {
    slug: "reunion-2026",
    title: "งานคืนสู่เหย้า 2569",
    event_date: "เสาร์ที่ 14 พ.ย. 2569 เวลา 18:00 น.",
    venue: "หอประชุมใหญ่สมาคมศิษย์เก่า",
    seats_per_table: 10,
    staff_contact: "081-234-5678 (คุณนิด)",
    group_unit_label: "รุ่น",
  };

  it("formats Template 1 (Announcement)", () => {
    const msg = formatAnnouncementMessage(sampleEvent, "https://checkyod.example.com/");
    expect(msg).toContain("งานคืนสู่เหย้า 2569");
    expect(msg).toContain("แจ้งจำนวนคนของรุ่นท่านได้เลย");
    expect(msg).not.toContain("จัดโต๊ะ");
    expect(msg).toContain("https://checkyod.example.com/e/reunion-2026");
    expect(msg).toContain("081-234-5678 (คุณนิด)");
  });

  it("formats Template 2 (Follow-up with ?group=<code>)", () => {
    const msg = formatFollowUpMessage(
      sampleEvent,
      { code: "15", label: "รุ่น 15", rep_name: "สมชาย" },
      "https://checkyod.example.com"
    );
    expect(msg).toContain("รุ่น 15");
    expect(msg).toContain("คุณสมชาย");
    expect(msg).toContain("https://checkyod.example.com/e/reunion-2026?group=15");
  });

  it("formats Template 3 (Real-time Summary) using custom group_unit_label", () => {
    const companyEvent = {
      ...sampleEvent,
      slug: "party-2026",
      title: "งานเลี้ยงปีใหม่บริษัท",
      group_unit_label: "แผนก",
    };
    const msg = formatSummaryMessage(
      companyEvent,
      [
        { code: "fin", label: "การเงิน", sort_order: 3, current_headcount: 0 },
        { code: "eng", label: "วิศวกรรม", sort_order: 1, current_headcount: 12 },
        { code: "sales", label: "ฝ่ายขาย", sort_order: 2, current_headcount: 10 },
      ],
      "https://checkyod.example.com",
      new Date("2026-11-01T10:30:00Z")
    );
    expect(msg).toContain("22 คน");
    expect(msg).toContain("2 / 3 แผนก");
    expect(msg).toContain("วิศวกรรม: 12 คน");
    expect(msg).toContain("ฝ่ายขาย: 10 คน");
    expect(msg).not.toContain("การเงิน:");
    expect(msg).not.toContain("โต๊ะ");
  });
});

describe("Zod schemas", () => {
  it("validates createEventSchema with defaults and group_unit_label", () => {
    const parsed = createEventSchema.parse({
      title: "คืนสู่เหย้า 2569",
      event_date: "2026-11-14T18:00",
      venue: "หอประชุม",
      slug: "",
      seats_per_table: "",
      staff_contact: "",
      group_unit_label: "แผนก",
      description: "แต่งกายชุดสุภาพ",
    });
    expect(parsed.seats_per_table).toBe(10);
    expect(parsed.slug).toBeUndefined();
    expect(parsed.staff_contact).toBeNull();
    expect(parsed.group_unit_label).toBe("แผนก");
    expect(parsed.description).toBe("แต่งกายชุดสุภาพ");
    expect(parsed.status).toBe("open");
  });

  it("normalizes group codes cleanly", () => {
    expect(normalizeGroupCode("  VIP & อาจารย์  ")).toBe("vip-อาจารย์");
    expect(normalizeGroupCode("รุ่น 15")).toBe("รุ่น-15");
  });

  it("rejects negative headcount", () => {
    const res = submitHeadcountSchema.safeParse({
      eventId: "11111111-1111-4111-8111-111111111111",
      eventGroupId: "22222222-2222-4222-8222-222222222222",
      actionType: "add",
      amount: -3,
    });
    expect(res.success).toBe(false);
  });
});
