import { z } from "zod";
import { handler, ok, parseBody, HttpError } from "@/server/http";
import { requirePaidApiProfile } from "@/server/access";
import { answerQuestion } from "@/server/learning/activities";

const Body = z.object({ questionId: z.uuid(), selectedIndex: z.number().int().min(0).max(3) });

export const POST = handler("activity.answer", async (req, ctx: RouteContext<"/api/activities/[id]/answer">) => {
  const profile = await requirePaidApiProfile();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const body = await parseBody(req, Body);
  return ok(await answerQuestion(profile.id, profile.timezone, id, body.questionId, body.selectedIndex));
}, { limit: { max: 60, windowSeconds: 60 } });
