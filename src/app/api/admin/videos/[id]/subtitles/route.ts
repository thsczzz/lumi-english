import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { saveSubtitle, fetchSubtitleText } from "@/server/admin";

const Body = z.object({
  language: z.string().trim().min(2).max(8),
  label: z.string().trim().min(1).max(40),
  content: z.string().max(3_000_000).optional(),
  url: z.string().max(2000).optional(),
}).refine((b) => b.content || b.url, "Envie o arquivo ou uma URL.");

export const POST = handler("admin.subtitle.save", async (req, ctx: RouteContext<"/api/admin/videos/[id]/subtitles">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const body = await parseBody(req, Body);
  const content = body.content ?? (await fetchSubtitleText(body.url!));
  return ok(await saveSubtitle(id, { language: body.language, label: body.label, content, source_url: body.url ?? null }));
});
