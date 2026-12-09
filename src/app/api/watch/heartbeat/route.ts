import { z } from "zod";
import { handler, ok, parseBody, requireApiUser } from "@/server/http";
import { requirePaidApiProfile } from "@/server/access";
import { heartbeat } from "@/server/learning/watch";

const Body = z.object({
  sessionId: z.uuid(),
  seq: z.number().int().min(1).max(1_000_000),
  ranges: z.array(z.tuple([z.number().min(0).max(86400), z.number().min(0).max(86400)])).max(200),
  position: z.number().min(0).max(86400),
  ended: z.boolean().optional(),
});

export const POST = handler("watch.heartbeat", async (req) => {
  // O id vem do login já verificado; o perfil (fuso horário) é lido em paralelo.
  const user = await requireApiUser();
  const body = await parseBody(req, Body);
  const tz = requirePaidApiProfile().then((p) => p.timezone);
  tz.catch(() => {});
  return ok(await heartbeat(user.id, tz, body));
}, { limit: { max: 40, windowSeconds: 60 } });
