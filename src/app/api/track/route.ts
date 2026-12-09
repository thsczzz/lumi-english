import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { track } from "@/server/launch";
import { getUser } from "@/server/auth";
import { cleanRef } from "@/lib/launch";

const Body = z.object({
  event: z.literal("landing_view"),
  ref: z.string().max(80).nullish(),
  visitor: z.string().regex(/^[a-z0-9-]{8,64}$/i).nullish(),
});

/** Conta uma visita na página inicial (uma por visitante a cada 30 min, controlado no navegador). */
export const POST = handler("funnel.track", async (req) => {
  const b = await parseBody(req, Body);
  const user = await getUser();
  await track(b.event, { ref: cleanRef(b.ref), visitor: b.visitor ?? null, userId: user?.id ?? null });
  return ok({ ok: true });
}, { limit: { max: 30, windowSeconds: 600 } });
