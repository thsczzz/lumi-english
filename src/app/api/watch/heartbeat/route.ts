import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { heartbeat } from "@/server/learning/watch";

const Body = z.object({
  sessionId: z.uuid(),
  seq: z.number().int().min(1).max(1_000_000),
  ranges: z.array(z.tuple([z.number().min(0).max(86400), z.number().min(0).max(86400)])).max(200),
  position: z.number().min(0).max(86400),
  ended: z.boolean().optional(),
});

export const POST = handler("watch.heartbeat", async (req) => {
  const profile = await requireApiProfile();
  const body = await parseBody(req, Body);
  return ok(await heartbeat(profile.id, profile.timezone, body));
}, { limit: { max: 40, windowSeconds: 60 } });
