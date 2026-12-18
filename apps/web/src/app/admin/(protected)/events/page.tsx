import { getAdminDb } from "@/lib/supabase/admin";
import { EventsManager } from "./EventsManager";

export const dynamic = "force-dynamic";

export default async function AdminEventsPage() {
  const db = getAdminDb();
  const { data: events } = await db
    .from("events")
    .select("*")
    .order("created_at", { ascending: false });

  return <EventsManager events={events ?? []} />;
}
