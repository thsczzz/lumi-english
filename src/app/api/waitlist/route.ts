import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { track, visitorContext } from "@/server/launch";
import { getUser } from "@/server/auth";
import { STREAMING_SERVICES } from "@/lib/launch";

const SERVICE_IDS = STREAMING_SERVICES.map((s) => s.id) as [string, ...string[]];

const Body = z.object({
  email: z.email("Informe um e-mail válido.").max(254),
  name: z.string().trim().max(80).optional(),
  whatsapp: z.string().trim().max(30).regex(/^[\d\s()+-]*$/, "Use só números no WhatsApp.").optional(),
  services: z.array(z.enum(SERVICE_IDS)).max(SERVICE_IDS.length).default([]),
});

/** Lista de espera da extensão para Netflix e Prime Video. */
export const POST = handler("waitlist.join", async (req) => {
  const b = await parseBody(req, Body);
  const [user, ctx] = await Promise.all([getUser(), visitorContext()]);
  const db = createAdminClient();
  const email = b.email.trim().toLowerCase();
  const { data: existing } = await db.from("waitlist").select("id").ilike("email", email).maybeSingle();
  if (existing) return ok({ joined: true, already: true });
  const { error } = await db.from("waitlist").insert({
    email, name: b.name || null, whatsapp: b.whatsapp || null, services: b.services, ref: ctx.ref, user_id: user?.id ?? null,
  });
  if (error && error.code !== "23505") throw error;
  await track("waitlist_join", { userId: user?.id ?? null });
  return ok({ joined: true });
}, { limit: { max: 5, windowSeconds: 600 } });
