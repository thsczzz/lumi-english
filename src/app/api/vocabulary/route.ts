import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { requirePaidApiProfile } from "@/server/access";
import { saveWord } from "@/server/learning/vocabulary";

const Body = z.object({
  term: z.string().min(1).max(80),
  translation: z.string().min(1).max(200),
  context_meaning: z.string().max(500).optional(),
  pronunciation: z.string().max(120).optional(),
  example_en: z.string().max(300).optional(),
  example_pt: z.string().max(300).optional(),
  source_video_id: z.uuid().nullable().optional(),
  source_quote: z.string().max(400).nullable().optional(),
});

export const POST = handler("vocabulary.save", async (req) => {
  const profile = await requirePaidApiProfile();
  const body = await parseBody(req, Body);
  return ok(await saveWord(profile.id, profile.timezone, body));
}, { limit: { max: 60, windowSeconds: 60 } });
