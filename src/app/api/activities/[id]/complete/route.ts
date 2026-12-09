import { z } from "zod";
import { handler, ok, HttpError } from "@/server/http";
import { requirePaidApiProfile } from "@/server/access";
import { completeActivity } from "@/server/learning/activities";

export const POST = handler("activity.complete", async (_req, ctx: RouteContext<"/api/activities/[id]/complete">) => {
  const profile = await requirePaidApiProfile();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  return ok(await completeActivity(profile.id, profile, id));
});
