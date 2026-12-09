import { z } from "zod";
import { handler, ok, parseBody, HttpError } from "@/server/http";
import { requirePaidApiProfile } from "@/server/access";
import { reviewWord } from "@/server/learning/vocabulary";

const Body = z.object({ grade: z.union([z.literal(0), z.literal(3), z.literal(4), z.literal(5)]), mode: z.enum(["flashcard", "quiz"]).default("flashcard") });

export const POST = handler("vocabulary.review", async (req, ctx: RouteContext<"/api/vocabulary/[id]/review">) => {
  const profile = await requirePaidApiProfile();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const { grade, mode } = await parseBody(req, Body);
  return ok(await reviewWord(profile.id, profile.timezone, id, grade, mode));
}, { limit: { max: 120, windowSeconds: 60 } });
