import "server-only";
import { createAdminClient } from "../supabase/server";
import type { Cue } from "@/lib/vtt";

export async function getEnglishCues(videoId: string): Promise<Cue[]> {
  const { data } = await createAdminClient()
    .from("subtitles")
    .select("language,cues")
    .eq("video_id", videoId)
    .in("language", ["en", "en-US", "en-GB"]);
  const row = (data ?? [])[0];
  return (row?.cues as Cue[]) ?? [];
}
