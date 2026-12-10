import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { generateQuestionsForVideo } from "@/server/ai/question-generator";

/** A IA pode levar alguns minutos em filmes longos (o limite do plano Hobby da Vercel é 300 s). */
export const maxDuration = 300;

const Body = z.object({ glossary: z.boolean().default(false) });

/** Gera perguntas com IA a partir da legenda em inglês. Elas entram como rascunho (inativas). */
export const POST = handler("admin.questions.generate", async (req, ctx: RouteContext<"/api/admin/videos/[id]/generate-questions">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const body = await parseBody(req, Body);
  return ok(await generateQuestionsForVideo(id, { glossary: body.glossary }));
}, { limit: { max: 40, windowSeconds: 3600 } });
