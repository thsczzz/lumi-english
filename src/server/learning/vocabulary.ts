import "server-only";
import crypto from "node:crypto";
import { createAdminClient } from "../supabase/server";
import { HttpError } from "../http";
import { consumeUsage, refundUsage } from "../plans";
import { getAIProvider } from "../ai";
import { AIError } from "../ai/types";
import { assertBudget, logAIUsage } from "../ai/usage";
import { DICTIONARY_SYSTEM, dictionaryPrompt } from "../ai/prompts";
import { DictionaryOutput } from "../ai/schemas";
import { env } from "../env";
import { nextReview, type Grade } from "@/lib/srs";
import { XP } from "@/lib/gamification";
import type { Cefr } from "@/lib/cefr";
import { recordStudy, checkAchievements } from "./progress";

export function normalizeTerm(t: string) {
  return t.trim().replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, "").replace(/\s+/g, " ").slice(0, 80);
}

/** Dicionário contextual com cache global (mesma palavra + mesma fala = sem nova chamada à IA). */
export async function lookup(userId: string, profile: { cefr_level: Cefr | null; timezone: string }, rawTerm: string, line: string) {
  const term = normalizeTerm(rawTerm);
  if (!term) throw new HttpError(400, "Selecione uma palavra.");
  const level = profile.cefr_level ?? "B1";
  const key = crypto.createHash("sha256").update(`${term.toLowerCase()}|${line.trim().toLowerCase()}|${level}`).digest("hex");
  const db = createAdminClient();
  const { data: cached } = await db.from("dictionary_cache").select("result,hits").eq("cache_key", key).maybeSingle();
  if (cached) {
    await db.from("dictionary_cache").update({ hits: cached.hits + 1 }).eq("cache_key", key);
    return { ...(cached.result as DictionaryOutput), cached: true };
  }
  await consumeUsage(userId, "dictionary_lookups", profile.timezone);
  const model = env.model("dictionary");
  try {
    await assertBudget();
    const { data, usage } = await getAIProvider().generateObject({
      feature: "dictionary", model, system: DICTIONARY_SYSTEM, prompt: dictionaryPrompt(term, line.slice(0, 400), level),
      schema: DictionaryOutput, maxTokens: 1500, effort: "low",
    });
    await logAIUsage(userId, "dictionary", usage);
    if (usage.provider !== "mock") await db.from("dictionary_cache").upsert({ cache_key: key, term, result: data });
    return { ...data, cached: false };
  } catch (e) {
    await refundUsage(userId, "dictionary_lookups", profile.timezone);
    await logAIUsage(userId, "dictionary", null, e instanceof Error ? e.message : String(e), model);
    throw new HttpError(503, e instanceof AIError ? e.message : "Dicionário indisponível no momento.");
  }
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
