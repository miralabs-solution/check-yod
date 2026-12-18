import { NextResponse } from "next/server";
import { calculateTables } from "@nab-toh/core";
import { getCurrentAdmin } from "@/lib/auth";
import { getAdminDb } from "@/lib/supabase/admin";

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const current = await getCurrentAdmin();
  if (!current) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getAdminDb();

  const [eventRes, summariesRes] = await Promise.all([
    db.from("events").select("*").eq("id", id).maybeSingle(),
    db
      .from("v_event_group_summary")
      .select("*")
      .eq("event_id", id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("label", { ascending: true }),
  ]);

  if (!eventRes.data) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const event = eventRes.data;
  const unit = event.group_unit_label?.trim() || "กลุ่ม";
  const rows = summariesRes.data ?? [];

  const header = [
    `รหัส${unit}`,
    `ชื่อ${unit}`,
    "จำนวนคน",
    "โต๊ะเต็ม",
    "เศษที่นั่ง",
    "สรุปโต๊ะ",
    "หมายเหตุล่าสุด",
    "ผู้แจ้งล่าสุด",
    `ตัวแทน${unit}`,
    `ติดต่อตัวแทน${unit}`,
  ];

  const lines = [header.map(escapeCsvCell).join(",")];

  for (const r of rows) {
    const calc = calculateTables(r.current_headcount, event.seats_per_table);
    lines.push(
      [
        r.code,
        r.label,
        r.current_headcount,
        calc.fullTables,
        calc.remainder,
        calc.displayText,
        r.latest_note,
        r.latest_reporter_name,
        r.rep_name,
        r.rep_contact,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  // UTF-8 with BOM so Microsoft Excel opens Thai characters cleanly
  const csvWithBom = `\uFEFF${lines.join("\r\n")}`;
  const safeSlug = event.slug.replace(/[^a-z0-9-_]/gi, "_");

  return new NextResponse(csvWithBom, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeSlug}-headcount.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
