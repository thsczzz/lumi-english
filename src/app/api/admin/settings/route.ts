import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";

const Body = z.object({
  checkpoint_interval_seconds: z.number().int().min(60).max(3600),
  questions_min: z.number().int().min(1).max(10),
  questions_max: z.number().int().min(1).max(10),
  min_transcript_words: z.number().int().min(0).max(500),
  level_change_min_answers: z.number().int().min(10).max(500),
}).refine((b) => b.questions_max >= b.questions_min, "Máximo deve ser ≥ mínimo.");

export const PUT = handler("admin.settings", async (req) => {
  await requireApiAdmin();
  const b = await parseBody(req, Body);
  await createAdminClient().from("app_settings").upsert([
    { key: "checkpoint_interval_seconds", value: b.checkpoint_interval_seconds },
    { key: "questions_per_checkpoint", value: { min: b.questions_min, max: b.questions_max } },
    { key: "min_transcript_words", value: b.min_transcript_words },
    { key: "level_change_min_answers", value: b.level_change_min_answers },
  ].map((r) => ({ ...r, updated_at: new Date().toISOString() })));
  return ok({ saved: true });
});
