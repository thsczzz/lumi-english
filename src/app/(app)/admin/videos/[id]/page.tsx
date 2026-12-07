import { notFound } from "next/navigation";
import { createAdminClient } from "@/server/supabase/server";
import { VideoForm } from "@/components/admin/video-form";
import { SubtitleManager } from "@/components/admin/subtitle-manager";

export default async function EditVideo({ params }: PageProps<"/admin/videos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = createAdminClient();
  const [{ data: video }, { data: cats }, { data: series }, { data: subs }, { data: ep }] = await Promise.all([
    db.from("videos").select("*").eq("id", id).maybeSingle(),
    db.from("video_categories").select("id, name").order("sort_order"),
    db.from("videos").select("id, title").eq("kind", "series").neq("id", id).order("title"),
    db.from("subtitles").select("id, language, label, cue_count, source_url, created_at").eq("video_id", id).order("language"),
    db.from("video_episodes").select("series_id, season, episode_number").eq("episode_id", id).maybeSingle(),
  ]);
  if (!video) notFound();
  return (
    <div className="space-y-6">
      <VideoForm categories={cats ?? []} series={series ?? []} initial={{ ...video, ...(ep ?? {}) }} />
      <SubtitleManager videoId={id} subtitles={subs ?? []} />
    </div>
  );
}
