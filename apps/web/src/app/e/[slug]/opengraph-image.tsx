import { ImageResponse } from "next/og";
import { formatEventDate } from "@check-yod/core";
import { getAdminDb } from "@/lib/supabase/admin";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let title = "ระบบเช็กยอดผู้เข้าร่วมงาน";
  let eventDate = "แจ้งจำนวนผู้เข้าร่วมงานของแต่ละกลุ่ม";
  let venue = "ไม่ต้องสมัครสมาชิก ไม่ต้องใส่รหัสผ่าน";
  let status = "open";

  try {
    const db = getAdminDb();
    const { data } = await db
      .from("events")
      .select("title, event_date, venue, status")
      .eq("slug", slug)
      .maybeSingle();

    if (data) {
      title = data.title;
      eventDate = formatEventDate(data.event_date);
      venue = data.venue;
      status = data.status;
    }
  } catch {
    // Fallback to generic card if DB is unreachable during build/preview
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "linear-gradient(135deg, #7a0922 0%, #560718 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "rgba(251,191,36,0.22)",
              color: "#fef3c7",
              padding: "12px 24px",
              borderRadius: "999px",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            ระบบเช็กยอดผู้เข้าร่วมงาน
          </div>
          <div
            style={{
              display: "flex",
              background: status === "open" ? "#d97706" : "#78716c",
              color: "#ffffff",
              padding: "10px 24px",
              borderRadius: "999px",
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            {status === "open" ? "เปิดรับแจ้งยอด" : "ปิดรับแจ้งยอดแล้ว"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: 60,
              fontWeight: 800,
              lineHeight: 1.2,
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 32, opacity: 0.92 }}>📅 {eventDate}</div>
          <div style={{ fontSize: 32, opacity: 0.92 }}>📍 {venue}</div>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: 26,
            opacity: 0.85,
            borderTop: "2px solid rgba(255,255,255,0.25)",
            paddingTop: "24px",
          }}
        >
          กดเปิดลิงก์เพื่อแจ้งจำนวนคนของรุ่นท่านได้ทันที · ไม่ต้องล็อกอิน
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
