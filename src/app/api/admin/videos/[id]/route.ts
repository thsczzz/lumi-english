import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { VideoInput, upsertVideo } from "@/server/admin";
import { createAdminClient } from "@/server/supabase/server";

export const PUT = handler("admin.video.update", async (req, ctx: RouteContext<"/api/admin/videos/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const body = await parseBody(req, VideoInput);
  return ok({ id: await upsertVideo(body, id) });
});

const Patch = z.object({ is_published: z.boolean().optional(), is_premium: z.boolean().optional() });
export const PATCH = handler("admin.video.patch", async (req, ctx: RouteContext<"/api/admin/videos/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  const body = await parseBody(req, Patch);
  const { error } = await createAdminClient().from("videos").update(body).eq("id", id);
  if (error) throw new HttpError(400, error.code === "23514" ? "Para publicar, cadastre URL do vídeo, fonte e licença." : error.message);
  return ok({ id });
});

export const DELETE = handler("admin.video.delete", async (_req, ctx: RouteContext<"/api/admin/videos/[id]">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  await createAdminClient().from("videos").delete().eq("id", id);
  return ok({ deleted: true });
});
