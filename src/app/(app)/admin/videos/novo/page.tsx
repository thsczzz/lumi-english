import { createAdminClient } from "@/server/supabase/server";
import { VideoForm } from "@/components/admin/video-form";

export default async function NewVideo() {
  const db = createAdminClient();
  const [{ data: cats }, { data: series }] = await Promise.all([
    db.from("video_categories").select("id, name").order("sort_order"),
    db.from("videos").select("id, title").eq("kind", "series").order("title"),
  ]);
  return <VideoForm categories={cats ?? []} series={series ?? []} />;
}
