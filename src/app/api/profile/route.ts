import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { createAdminClient } from "@/server/supabase/server";

const Body = z.object({
  full_name: z.string().trim().min(1).max(80).optional(),
  daily_goal_minutes: z.number().int().min(5).max(120).optional(),
  timezone: z.string().max(64).optional(),
  preferences: z.object({
    subtitles: z.enum(["en", "pt", "off"]).optional(),
    autoPause: z.boolean().optional(),
    explanations: z.enum(["pt", "en"]).optional(),
  }).optional(),
});

export const POST = handler("profile.update", async (req) => {
  const profile = await requireApiProfile();
  const body = await parseBody(req, Body);
  if (body.timezone) {
    try { new Intl.DateTimeFormat("en", { timeZone: body.timezone }); } catch { delete body.timezone; }
  }
  const update: Record<string, unknown> = {};
  if (body.full_name) update.full_name = body.full_name;
  if (body.daily_goal_minutes) update.daily_goal_minutes = body.daily_goal_minutes;
  if (body.timezone) update.timezone = body.timezone;
  if (body.preferences) update.preferences = { ...profile.preferences, ...body.preferences };
  await createAdminClient().from("users_profiles").update(update).eq("id", profile.id);
  return ok({ saved: true });
});
