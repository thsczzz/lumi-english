import { z } from "zod";
import { handler, ok, HttpError } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { skipActivity } from "@/server/learning/activities";

export const POST = handler("activity.skip", async (_req, ctx: RouteContext<"/api/activities/[id]/skip">) => {
  const profile = await requireApiProfile();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  return ok(await skipActivity(profile.id, id));
});
