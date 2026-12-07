import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { createAdminClient } from "@/server/supabase/server";

const Body = z.object({ accept: z.boolean() });

export const POST = handler("profile.level_suggestion", async (req) => {
  const profile = await requireApiProfile();
  const { accept } = await parseBody(req, Body);
  const db = createAdminClient();
  if (accept && profile.level_suggestion) {
    await db.from("user_levels").insert({ user_id: profile.id, level: profile.level_suggestion, source: "adaptive" });
    await db.from("users_profiles").update({ cefr_level: profile.level_suggestion, level_suggestion: null }).eq("id", profile.id);
    return ok({ level: profile.level_suggestion });
  }
  await db.from("users_profiles").update({ level_suggestion: null }).eq("id", profile.id);
  return ok({ level: profile.cefr_level });
});
