import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { QuestionInput } from "@/server/learning/questions";
import { dbError } from "@/server/admin";

/** Cria uma pergunta ou importa várias de uma vez ({ questions: [...] }). */
const Body = z.union([QuestionInput, z.object({ questions: z.array(QuestionInput).min(1).max(200) })]);

export const POST = handler("admin.question.create", async (req, ctx: RouteContext<"/api/admin/videos/[id]/questions">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const body = await parseBody(req, Body);
  const list = "questions" in body ? body.questions : [body];
  const { data, error } = await createAdminClient().from("video_questions").insert(list.map((q) => ({ ...q, video_id: id }))).select("id");
  if (error) throw dbError(error);
  return ok({ created: data?.length ?? 0, ids: (data ?? []).map((d) => d.id) });
});
