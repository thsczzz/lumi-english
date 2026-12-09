import { z } from "zod";
import { handler, ok, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { dbError } from "@/server/admin";

/** Publica (ativa) todas as perguntas em rascunho do vídeo de uma vez. */
export const POST = handler("admin.questions.publish", async (_req, ctx: RouteContext<"/api/admin/videos/[id]/questions/publish">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const { data, error } = await createAdminClient().from("video_questions").update({ is_active: true }).eq("video_id", id).eq("is_active", false).select("id");
  if (error) throw dbError(error);
  return ok({ published: data?.length ?? 0 });
});
