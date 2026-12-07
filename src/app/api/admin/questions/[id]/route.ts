import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { QuestionInput } from "@/server/learning/questions";
import { dbError } from "@/server/admin";

export const PUT = handler("admin.question.update", async (req, ctx: RouteContext<"/api/admin/questions/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const body = await parseBody(req, QuestionInput);
  const { error } = await createAdminClient().from("video_questions").update(body).eq("id", id);
  if (error) throw dbError(error);
  return ok({ id });
});

export const DELETE = handler("admin.question.delete", async (_req, ctx: RouteContext<"/api/admin/questions/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  await createAdminClient().from("video_questions").delete().eq("id", id);
  return ok({ deleted: true });
});
