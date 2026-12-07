import { handler, ok, HttpError } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { getActivityForClient } from "@/server/learning/activities";
import { z } from "zod";

export const GET = handler("activity.get", async (_req, ctx: RouteContext<"/api/activities/[id]">) => {
  const profile = await requireApiProfile();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  return ok(await getActivityForClient(profile.id, id));
});
