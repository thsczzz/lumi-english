import { handler, ok, HttpError } from "@/server/http";
import { requirePaidApiProfile } from "@/server/access";
import { generateActivity } from "@/server/learning/activities";
import { z } from "zod";

export const maxDuration = 120;

export const POST = handler("activity.generate", async (_req, ctx: RouteContext<"/api/activities/[id]/generate">) => {
  const profile = await requirePaidApiProfile();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  return ok(await generateActivity(profile.id, profile, id));
}, { limit: { max: 20, windowSeconds: 60 } });
