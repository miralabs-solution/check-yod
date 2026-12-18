import { describe, expect, it } from "vitest";
import {
  calculateEventTableSummary,
  calculateTables,
  createEventSchema,
  formatAnnouncementMessage,
  formatFollowUpMessage,
  formatSummaryMessage,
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
  it("summarizes across generations accurately", () => {
    const summary = calculateEventTableSummary([12, 0, 10, 4, 0], 10);
    expect(summary).toEqual({
      totalHeadcount: 26,
      respondedGenerations: 3,
      totalGenerations: 5,
      combinedTablesCeil: 3,
      dedicatedFullTables: 2,
      totalRemainderSeats: 6,
      perGenerationTablesCeil: 4,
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
  };

  it("formats Template 1 (Announcement)", () => {
    const msg = formatAnnouncementMessage(sampleEvent, "https://nabtoh.example.com/");
    expect(msg).toContain("งานคืนสู่เหย้า 2569");
    expect(msg).toContain("https://nabtoh.example.com/e/reunion-2026");
    expect(msg).toContain("081-234-5678 (คุณนิด)");
  });

  it("formats Template 2 (Follow-up with ?gen=XX)", () => {
    const msg = formatFollowUpMessage(sampleEvent, 15, "https://nabtoh.example.com", "สมชาย");
    expect(msg).toContain("รุ่น 15");
    expect(msg).toContain("คุณสมชาย");
    expect(msg).toContain("https://nabtoh.example.com/e/reunion-2026?gen=15");
  });

  it("formats Template 3 (Real-time Summary) listing only active generations", () => {
    const msg = formatSummaryMessage(
      sampleEvent,
      [
        { generation_id: 1, label: "รุ่น 1", current_headcount: 0 },
        { generation_id: 15, label: "รุ่น 15", current_headcount: 12 },
        { generation_id: 20, label: "รุ่น 20", current_headcount: 10 },
      ],
      "https://nabtoh.example.com",
      new Date("2026-11-01T10:30:00Z")
    );
    expect(msg).toContain("22 คน");
    expect(msg).toContain("2 / 3 รุ่น");
    expect(msg).toContain("รุ่น 15: 12 คน (1 โต๊ะ + เศษ 2)");
    expect(msg).toContain("รุ่น 20: 10 คน (1 โต๊ะ)");
    expect(msg).not.toContain("รุ่น 1:");
  });
});

describe("Zod schemas", () => {
  it("validates createEventSchema with only required fields", () => {
    const parsed = createEventSchema.parse({
      title: "คืนสู่เหย้า 2569",
      event_date: "2026-11-14T18:00",
      venue: "หอประชุม",
      slug: "",
      seats_per_table: "",
      staff_contact: "",
      description: "แต่งกายชุดสุภาพ",
    });
    expect(parsed.seats_per_table).toBe(10);
    expect(parsed.slug).toBeUndefined();
    expect(parsed.staff_contact).toBeNull();
    expect(parsed.description).toBe("แต่งกายชุดสุภาพ");
    expect(parsed.status).toBe("open");
  });

  it("rejects negative headcount", () => {
    const res = submitHeadcountSchema.safeParse({
      eventId: "11111111-1111-4111-8111-111111111111",
      generationId: 15,
      actionType: "add",
      amount: -3,
    });
    expect(res.success).toBe(false);
  });
});
