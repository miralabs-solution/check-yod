import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatEventDate } from "@check-yod/core";
import { getAdminDb } from "@/lib/supabase/admin";
import { PublicEventForm, type PublicGroupInfo } from "./PublicEventForm";

export const dynamic = "force-dynamic";

async function getEventBySlug(slug: string) {
  const db = getAdminDb();
  const { data } = await db
    .from("events")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  return data;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);

  if (!event) {
    return {
      title: "ไม่พบงานที่ต้องการ | เช็กยอด",
    };
  }

  const unit = event.group_unit_label?.trim() || "กลุ่ม";
  const title = `แจ้งยอดร่วมงาน: ${event.title}`;
  const description = `📅 ${formatEventDate(event.event_date)} | 📍 ${event.venue} — กดเพื่อแจ้งจำนวนคนของ${unit}ท่านได้ทันที ไม่ต้องล็อกอิน`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "th_TH",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ group?: string; gen?: string }>;
}) {
  const { slug } = await params;
  const { group, gen } = await searchParams;

  const event = await getEventBySlug(slug);
  if (!event) {
    notFound();
  }

  const db = getAdminDb();
  const { data: summaries } = await db
    .from("v_event_group_summary")
    .select("event_group_id, code, label, current_headcount, latest_reporter_name")
    .eq("event_id", event.id)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("label", { ascending: true });

  const groups: PublicGroupInfo[] = (summaries ?? []).map((row) => ({
    id: row.event_group_id,
    code: row.code,
    label: row.label,
    current_headcount: row.current_headcount,
    latest_reporter_name: row.latest_reporter_name,
  }));

  // Support ?group=<code> and legacy ?gen=<number>
  const rawCode = (group ?? gen ?? "").trim().toLowerCase();
  const matchedGroup = rawCode
    ? groups.find((g) => g.code.toLowerCase() === rawCode) ?? null
    : null;

  return (
    <main className="min-h-screen bg-[#fafafa] pb-16">
      <div className="h-0.5 w-full bg-[#7a1228]" />
      <PublicEventForm
        event={event}
        groups={groups}
        initialGroupId={matchedGroup?.id ?? null}
      />
    </main>
  );
}
