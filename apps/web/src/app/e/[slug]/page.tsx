import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatEventDate } from "@nab-toh/core";
import { getAdminDb } from "@/lib/supabase/admin";
import { PublicEventForm, type PublicGenerationInfo } from "./PublicEventForm";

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
      title: "ไม่พบงานที่ต้องการ | นับโต๊ะ",
    };
  }

  const title = `แจ้งยอดร่วมงาน: ${event.title}`;
  const description = `📅 ${formatEventDate(event.event_date)} | 📍 ${event.venue} — กดเพื่อแจ้งจำนวนคนของรุ่นท่านได้ทันที ไม่ต้องล็อกอิน`;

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
  searchParams: Promise<{ gen?: string }>;
}) {
  const { slug } = await params;
  const { gen } = await searchParams;

  const event = await getEventBySlug(slug);
  if (!event) {
    notFound();
  }

  const db = getAdminDb();
  const { data: summaries } = await db
    .from("v_event_generation_summary")
    .select("generation_id, label, current_headcount, latest_reporter_name")
    .eq("event_id", event.id)
    .order("generation_id", { ascending: true });

  const generations: PublicGenerationInfo[] = (summaries ?? []).map((row) => ({
    generation_id: row.generation_id,
    label: row.label,
    current_headcount: row.current_headcount,
    latest_reporter_name: row.latest_reporter_name,
  }));

  const parsedGen = gen ? Number(gen) : NaN;
  const initialGenId =
    Number.isInteger(parsedGen) && parsedGen > 0 ? parsedGen : null;

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      <PublicEventForm
        event={event}
        generations={generations}
        initialGenId={initialGenId}
      />
    </main>
  );
}
