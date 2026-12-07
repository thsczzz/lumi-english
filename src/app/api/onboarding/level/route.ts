import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { createAdminClient } from "@/server/supabase/server";
import { CEFR_LEVELS } from "@/lib/cefr";

const Body = z.object({
  level: z.enum(CEFR_LEVELS),
  dailyGoal: z.number().int().min(5).max(120).optional(),
  focusSkills: z.array(z.string().max(20)).max(5).optional(),
});

/** Nível escolhido pelo próprio aluno (sem teste) ou ajuste manual no perfil. */
export const POST = handler("onboarding.level", async (req) => {
  const profile = await requireApiProfile();
  const body = await parseBody(req, Body);
  const db = createAdminClient();
  await db.from("user_levels").insert({ user_id: profile.id, level: body.level, source: "self" });
  await db.from("users_profiles").update({
    cefr_level: body.level,
    onboarding_completed: true,
    level_suggestion: null,
    ...(body.dailyGoal ? { daily_goal_minutes: body.dailyGoal } : {}),
    ...(body.focusSkills ? { preferences: { ...profile.preferences, focusSkills: body.focusSkills } } : {}),
  }).eq("id", profile.id);
  return ok({ level: body.level });
});
