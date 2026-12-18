import { notFound } from "next/navigation";
import { getAdminDb } from "@/lib/supabase/admin";
import { getSiteBaseUrl } from "@/lib/site-url";
import { EventDashboardClient } from "./EventDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminEventDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = getAdminDb();

  const [eventRes, summariesRes, logsRes, feedbacksRes, baseUrl] = await Promise.all([
    db.from("events").select("*").eq("id", id).maybeSingle(),
    db
      .from("v_event_group_summary")
      .select("*")
      .eq("event_id", id)
      .order("sort_order", { ascending: true })
      .order("label", { ascending: true }),
    db
      .from("headcount_reports")
      .select("*")
      .eq("event_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("feedbacks")
      .select("*")
      .eq("event_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
    getSiteBaseUrl(),
  ]);

  if (!eventRes.data) {
    notFound();
  }

  return (
    <EventDashboardClient
      event={eventRes.data}
      summaries={summariesRes.data ?? []}
      auditLogs={logsRes.data ?? []}
      feedbacks={feedbacksRes.data ?? []}
      baseUrl={baseUrl}
    />
  );
}
