import { z } from "zod";
import { SKILLS } from "@/lib/adaptive";

/** Formato pedido à IA (simples, compatível com structured outputs). */
export const QuestionSetOutput = z.object({
  questions: z.array(
    z.object({
      skill: z.enum(SKILLS),
      prompt: z.string(),
      quote: z.string().nullable(),
      quote_time_seconds: z.number().nullable(),
      options: z.array(z.string()),
      correct_index: z.number().int(),
      explanation_pt: z.string(),
      structure_note: z.string().nullable(),
      examples: z.array(z.object({ en: z.string(), pt: z.string() })),
    }),
  ),
});
export type QuestionSetOutput = z.infer<typeof QuestionSetOutput>;

/** Validação estrita feita pelo backend antes de salvar/renderizar. */
export const StrictQuestion = z
  .object({
    skill: z.enum(SKILLS),
    prompt: z.string().min(5).max(400),
    quote: z.string().max(400).nullable(),
    quote_time_seconds: z.number().min(0).nullable(),
    options: z.array(z.string().min(1).max(200)).length(4),
    correct_index: z.number().int().min(0).max(3),
    explanation_pt: z.string().min(10).max(1500),
    structure_note: z.string().max(800).nullable(),
    examples: z.array(z.object({ en: z.string().min(2).max(300), pt: z.string().min(2).max(300) })).min(1).max(3),
  })
  .refine((q) => new Set(q.options.map((o) => o.trim().toLowerCase())).size === 4, "Opções repetidas");

export function validateQuestionSet(out: QuestionSetOutput, expected: number) {
  const valid = out.questions.map((q) => StrictQuestion.safeParse(q)).filter((r) => r.success).map((r) => r.data!);
  if (valid.length < Math.min(3, expected)) {
    throw new Error(`IA retornou ${valid.length} perguntas válidas (esperado ${expected}).`);
  }
  return valid.slice(0, expected);
}

export const DictionaryOutput = z.object({
  term: z.string(),
  lemma: z.string(),
  part_of_speech: z.string(),
  translation: z.string(),
  context_meaning: z.string(),
  pronunciation_ipa: z.string(),
  pronunciation_tip_pt: z.string(),
  example_en: z.string(),
  example_pt: z.string(),
  usage_note: z.string().nullable(),
});
export type DictionaryOutput = z.infer<typeof DictionaryOutput>;
