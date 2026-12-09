import { z } from "zod";
import { handler, ok, HttpError } from "@/server/http";
import { requirePaidApiProfile } from "@/server/access";
import { createAdminClient } from "@/server/supabase/server";

/** Legendas (cues) de um vídeo publicado, para o player renderizar e permitir clique nas palavras. */
export const GET = handler("video.subtitles", async (req, ctx: RouteContext<"/api/videos/[id]/subtitles">) => {
  await requirePaidApiProfile();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const lang = new URL(req.url).searchParams.get("lang") ?? "en";
  const db = createAdminClient();
  const { data: video } = await db.from("videos").select("id").eq("id", id).eq("is_published", true).maybeSingle();
  if (!video) throw new HttpError(404, "Conteúdo não encontrado.");
  const { data } = await db.from("subtitles").select("language,label,cues").eq("video_id", id).eq("language", lang).maybeSingle();
  if (!data) throw new HttpError(404, "Legenda não disponível neste idioma.");
  return ok(data, { headers: { "Cache-Control": "private, max-age=3600" } });
});
