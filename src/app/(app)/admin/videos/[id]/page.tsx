import { notFound } from "next/navigation";
import { createAdminClient } from "@/server/supabase/server";
import { VideoForm } from "@/components/admin/video-form";
import { SubtitleManager } from "@/components/admin/subtitle-manager";
import { QuestionManager, type AdminQuestion } from "@/components/admin/question-manager";
import { GlossaryManager, type AdminTerm } from "@/components/admin/glossary-manager";
import { getSetting } from "@/server/plans";
import type { Cue } from "@/lib/vtt";

export default async function EditVideo({ params }: PageProps<"/admin/videos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = createAdminClient();
  const [{ data: video }, { data: cats }, { data: series }, { data: subs }, { data: ep }, { data: questions }, { data: glossary }, { data: enSub }, interval, perPause] = await Promise.all([
    db.from("videos").select("*").eq("id", id).maybeSingle(),
    db.from("video_categories").select("id, name").order("sort_order"),
    db.from("videos").select("id, title").eq("kind", "series").neq("id", id).order("title"),
    db.from("subtitles").select("id, language, label, cue_count, source_url, created_at").eq("video_id", id).order("language"),
    db.from("video_episodes").select("series_id, season, episode_number").eq("episode_id", id).maybeSingle(),
    db.from("video_questions").select("*").eq("video_id", id).order("time_seconds"),
    db.from("video_glossary").select("id,term,translation,context_meaning,part_of_speech,pronunciation,example_en,example_pt").eq("video_id", id),
    db.from("subtitles").select("cues").eq("video_id", id).eq("language", "en").maybeSingle(),
    getSetting("checkpoint_interval_seconds", 600),
    getSetting("questions_per_checkpoint", { min: 1, max: 5 }) as Promise<{ min: number; max: number }>,
  ]);
  const cues = ((enSub?.cues ?? []) as Cue[]);
  if (!video) notFound();
  return (
    <div className="space-y-6">
      <VideoForm categories={cats ?? []} series={series ?? []} initial={{ ...video, ...(ep ?? {}) }} />
      <QuestionManager videoId={id} cues={cues} intervalSeconds={Number(interval) || 600} maxPerPause={perPause.max}
        questions={(questions ?? []).map((q) => ({ ...q, time_seconds: Number(q.time_seconds) })) as AdminQuestion[]} />
      <GlossaryManager videoId={id} terms={(glossary ?? []) as AdminTerm[]} subtitleText={cues.map((c) => c.t).join(" ")} />
      <SubtitleManager videoId={id} subtitles={subs ?? []} />
    </div>
  );
}
