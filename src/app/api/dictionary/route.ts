import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { lookup } from "@/server/learning/vocabulary";

const Body = z.object({ term: z.string().min(1).max(80), line: z.string().max(400).default("") });

export const POST = handler("dictionary", async (req) => {
  const profile = await requireApiProfile();
  const { term, line } = await parseBody(req, Body);
  return ok(await lookup(profile.id, profile, term, line));
}, { limit: { max: 30, windowSeconds: 60 } });
