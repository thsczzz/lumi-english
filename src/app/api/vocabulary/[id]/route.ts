import { z } from "zod";
import { handler, ok, HttpError } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { createAdminClient } from "@/server/supabase/server";

export const DELETE = handler("vocabulary.delete", async (_req, ctx: RouteContext<"/api/vocabulary/[id]">) => {
  const profile = await requireApiProfile();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  await createAdminClient().from("saved_vocabulary").delete().eq("id", id).eq("user_id", profile.id);
  return ok({ deleted: true });
});
