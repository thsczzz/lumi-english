import "server-only";
import { createAdminClient } from "../supabase/server";
import { HttpError } from "../http";
import { nextReview, type Grade } from "@/lib/srs";
import { XP } from "@/lib/gamification";
import { recordStudy, checkAchievements } from "./progress";

export function normalizeTerm(t: string) {
  return t.trim().replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, "").replace(/\s+/g, " ").slice(0, 80);
}

export type GlossaryEntry = {
  id: string; term: string; translation: string; context_meaning: string; part_of_speech: string;
  pronunciation: string; example_en: string; example_pt: string;
};

/** Glossário do vídeo (cadastrado no painel). Termos mais longos primeiro, para casar expressões antes de palavras soltas. */
export async function getGlossary(videoId: string): Promise<GlossaryEntry[]> {
  const { data } = await createAdminClient().from("video_glossary")
    .select("id,term,translation,context_meaning,part_of_speech,pronunciation,example_en,example_pt").eq("video_id", videoId);
  return ((data ?? []) as GlossaryEntry[]).sort((x, y) => y.term.length - x.term.length);
}

export type SaveWordInput = {
  term: string; translation: string; context_meaning?: string; pronunciation?: string;
  example_en?: string; example_pt?: string; source_video_id?: string | null; source_quote?: string | null;
};

export async function saveWord(userId: string, timezone: string, input: SaveWordInput) {
  const db = createAdminClient();
  const term = input.term.trim().slice(0, 80);
  const { data, error } = await db.from("saved_vocabulary").upsert({
    user_id: userId, term,
    translation: input.translation.slice(0, 200),
    context_meaning: (input.context_meaning ?? "").slice(0, 500),
    pronunciation: (input.pronunciation ?? "").slice(0, 120),
    example_en: (input.example_en ?? "").slice(0, 300),
    example_pt: (input.example_pt ?? "").slice(0, 300),
    source_video_id: input.source_video_id ?? null,
    source_quote: input.source_quote?.slice(0, 400) ?? null,
  }, { onConflict: "user_id,term_key", ignoreDuplicates: true }).select("id");
  if (error) throw new HttpError(500, "Não foi possível salvar a palavra.");
  const isNew = Boolean(data?.length);
  if (isNew) await recordStudy(userId, timezone, XP.wordSaved, { words: 1 });
  const achievements = isNew ? await checkAchievements(userId, timezone) : [];
  return { saved: true, alreadySaved: !isNew, achievements };
}

export async function reviewWord(userId: string, timezone: string, vocabId: string, grade: Grade, mode: "flashcard" | "quiz") {
  const db = createAdminClient();
  const { data: w } = await db.from("saved_vocabulary").select("*").eq("id", vocabId).eq("user_id", userId).maybeSingle();
  if (!w) throw new HttpError(404, "Palavra não encontrada.");
  const r = nextReview({ ease: Number(w.ease), intervalDays: w.interval_days, repetitions: w.repetitions, lapses: w.lapses }, grade);
  await db.from("saved_vocabulary").update({
    ease: r.state.ease, interval_days: r.state.intervalDays, repetitions: r.state.repetitions, lapses: r.state.lapses,
    due_at: r.dueAt.toISOString(), learned: r.learned,
  }).eq("id", w.id);
  await db.from("vocabulary_reviews").insert({ user_id: userId, vocabulary_id: w.id, grade, mode, previous_interval: w.interval_days, new_interval: r.state.intervalDays });
  await recordStudy(userId, timezone, XP.review, { reviews: 1 });
  const achievements = await checkAchievements(userId, timezone);
  return { intervalDays: r.state.intervalDays, dueAt: r.dueAt.toISOString(), learned: r.learned, achievements };
}
