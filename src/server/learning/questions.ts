import "server-only";
import { z } from "zod";
import { createAdminClient } from "../supabase/server";
import { CEFR_LEVELS } from "@/lib/cefr";
import { SKILLS, type Skill } from "@/lib/adaptive";
export { pickQuestions } from "@/lib/question-picker";

/** Pergunta cadastrada pelo administrador para um momento do vídeo. */
export const QuestionInput = z.object({
  time_seconds: z.number().min(0).max(86400),
  skill: z.enum(SKILLS as unknown as [Skill, ...Skill[]]),
  cefr_level: z.enum(CEFR_LEVELS).nullable().optional(),
  prompt: z.string().trim().min(3).max(500),
  quote: z.string().trim().max(400).nullable().optional().transform((v) => v || null),
  options: z.array(z.string().trim().min(1).max(200)).min(2).max(4),
  correct_index: z.number().int().min(0).max(3),
  explanation_pt: z.string().trim().min(3).max(2000),
  structure_note: z.string().trim().max(500).nullable().optional().transform((v) => v || null),
  examples: z.array(z.object({ en: z.string().trim().min(1).max(300), pt: z.string().trim().min(1).max(300) })).max(3).default([]),
  is_active: z.boolean().default(true),
}).refine((q) => q.correct_index < q.options.length, { message: "A resposta correta precisa ser uma das alternativas.", path: ["correct_index"] })
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase())).size === q.options.length, { message: "As alternativas não podem se repetir.", path: ["options"] });
export type QuestionInput = z.infer<typeof QuestionInput>;

export type VideoQuestion = QuestionInput & { id: string; video_id: string };

/** Perguntas ativas do vídeo até a posição atual que o aluno ainda não respondeu neste vídeo. */
export async function availableQuestions(userId: string, videoId: string, upToSeconds: number): Promise<VideoQuestion[]> {
  const db = createAdminClient();
  const [{ data: qs }, { data: used }] = await Promise.all([
    db.from("video_questions").select("*").eq("video_id", videoId).eq("is_active", true).lte("time_seconds", upToSeconds + 1).order("time_seconds"),
    db.from("generated_questions").select("source_question_id, learning_activities!inner(video_id)").eq("user_id", userId).eq("learning_activities.video_id", videoId).not("source_question_id", "is", null),
  ]);
  const usedIds = new Set((used ?? []).map((u) => u.source_question_id as string));
  return ((qs ?? []) as VideoQuestion[]).filter((q) => !usedIds.has(q.id)).map((q) => ({ ...q, time_seconds: Number(q.time_seconds) }));
}

