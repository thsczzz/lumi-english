import { createAdminClient } from "@/server/supabase/server";
import { CategoryManager } from "@/components/admin/category-manager";

export default async function AdminCategories() {
  const db = createAdminClient();
  const [{ data: cats }, { data: vids }] = await Promise.all([
    db.from("video_categories").select("id, name, slug, sort_order").order("sort_order"),
    db.from("videos").select("category_id"),
  ]);
  const counts: Record<string, number> = {};
  for (const v of vids ?? []) if (v.category_id) counts[v.category_id] = (counts[v.category_id] ?? 0) + 1;
  return <CategoryManager categories={(cats ?? []).map((c) => ({ ...c, count: counts[c.id] ?? 0 }))} />;
}
