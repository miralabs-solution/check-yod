import { getAdminDb } from "@/lib/supabase/admin";
import type { GroupTemplateItemRow, GroupTemplateRow } from "@check-yod/db";
import { GroupsManager } from "./GroupsManager";

export const dynamic = "force-dynamic";

export interface GroupTemplateWithItems extends GroupTemplateRow {
  items: GroupTemplateItemRow[];
}

export default async function AdminGroupsPage() {
  const db = getAdminDb();

  const [templatesRes, itemsRes] = await Promise.all([
    db.from("group_templates").select("*").order("created_at", { ascending: true }),
    db
      .from("group_template_items")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("code", { ascending: true }),
  ]);

  const itemsByTemplate = new Map<string, GroupTemplateItemRow[]>();
  for (const item of itemsRes.data ?? []) {
    const list = itemsByTemplate.get(item.template_id) ?? [];
    list.push(item);
    itemsByTemplate.set(item.template_id, list);
  }

  const templates: GroupTemplateWithItems[] = (templatesRes.data ?? []).map((t) => ({
    ...t,
    items: itemsByTemplate.get(t.id) ?? [],
  }));

  return <GroupsManager templates={templates} />;
}
