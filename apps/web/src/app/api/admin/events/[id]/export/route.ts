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
      .from("v_event_generation_summary")
      .select("*")
      .eq("event_id", id)
      .order("generation_id", { ascending: true }),
  ]);

  if (!eventRes.data) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const event = eventRes.data;
  const rows = summariesRes.data ?? [];

  const header = [
    "เลขรุ่น",
    "ชื่อรุ่น",
    "จำนวนคน",
    "โต๊ะเต็ม",
    "เศษที่นั่ง",
    "สรุปโต๊ะ",
    "หมายเหตุล่าสุด",
    "ผู้แจ้งล่าสุด",
    "ตัวแทนรุ่น",
    "ติดต่อตัวแทนรุ่น",
  ];

  const lines = [header.map(escapeCsvCell).join(",")];

  for (const r of rows) {
    const calc = calculateTables(r.current_headcount, event.seats_per_table);
    lines.push(
      [
        r.generation_id,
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
