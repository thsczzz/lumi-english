import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { createAdminClient } from "@/server/supabase/server";
import { scorePlacement } from "@/lib/placement";

const Body = z.object({ answers: z.record(z.string().max(10), z.number().int().min(0).max(3)) });

export const POST = handler("onboarding.placement", async (req) => {
  const profile = await requireApiProfile();
  const { answers } = await parseBody(req, Body);
  const result = scorePlacement(answers);
  const db = createAdminClient();
  await db.from("user_levels").insert({ user_id: profile.id, level: result.level, source: "placement", score: result.totalCorrect, details: result.perLevel });
  await db.from("users_profiles").update({ cefr_level: result.level, onboarding_completed: true }).eq("id", profile.id);
  return ok(result);
}, { limit: { max: 10, windowSeconds: 60 } });
