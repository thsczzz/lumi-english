import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { GlossaryInput, dbError } from "@/server/admin";

export const PUT = handler("admin.glossary.update", async (req, ctx: RouteContext<"/api/admin/glossary/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const body = await parseBody(req, GlossaryInput);
  const { error } = await createAdminClient().from("video_glossary").update(body).eq("id", id);
  if (error) throw dbError(error, "Este termo já está no glossário do vídeo.");
  return ok({ id });
});

export const DELETE = handler("admin.glossary.delete", async (_req, ctx: RouteContext<"/api/admin/glossary/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  await createAdminClient().from("video_glossary").delete().eq("id", id);
  return ok({ deleted: true });
});
