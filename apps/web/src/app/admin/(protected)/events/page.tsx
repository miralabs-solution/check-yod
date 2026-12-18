import { getAdminDb } from "@/lib/supabase/admin";
import { EventsManager, type TemplateOption } from "./EventsManager";

export const dynamic = "force-dynamic";

export default async function AdminEventsPage() {
  const db = getAdminDb();

  const [eventsRes, templatesRes, itemsRes] = await Promise.all([
    db.from("events").select("*").order("created_at", { ascending: false }),
    db.from("group_templates").select("*").order("created_at", { ascending: true }),
    db.from("group_template_items").select("template_id"),
  ]);

  const countByTpl = new Map<string, number>();
  for (const item of itemsRes.data ?? []) {
    countByTpl.set(item.template_id, (countByTpl.get(item.template_id) ?? 0) + 1);
  }

  const templateOptions: TemplateOption[] = (templatesRes.data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    unit_label: t.unit_label,
    itemCount: countByTpl.get(t.id) ?? 0,
  }));

  return (
    <EventsManager
      events={eventsRes.data ?? []}
      templates={templateOptions}
    />
  );
}
