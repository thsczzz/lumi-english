import { z } from "zod";
import { handler, ok, parseBody, requireApiAdmin, HttpError } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { GlossaryInput, dbError } from "@/server/admin";

/** Cria um termo ou importa vários ({ terms: [...] }); termos repetidos são atualizados. */
const Body = z.union([GlossaryInput, z.object({ terms: z.array(GlossaryInput).min(1).max(500) })]);

export const POST = handler("admin.glossary.create", async (req, ctx: RouteContext<"/api/admin/videos/[id]/glossary">) => {
  await requireApiAdmin();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "ID inválido.");
  const body = await parseBody(req, Body);
  const list = "terms" in body ? body.terms : [body];
  const db = createAdminClient();
  if (!("terms" in body)) {
    const { data, error } = await db.from("video_glossary").insert({ ...body, video_id: id }).select("id").single();
    if (error) throw dbError(error, "Este termo já está no glossário do vídeo.");
    return ok({ created: 1, ids: [data.id] });
  }
  // Importação em lote: o último valor de cada termo vence
  const byKey = new Map(list.map((t) => [t.term.trim().toLowerCase(), t]));
  const { data, error } = await db.from("video_glossary").upsert([...byKey.values()].map((t) => ({ ...t, video_id: id })), { onConflict: "video_id,term_key" }).select("id");
  if (error) throw dbError(error);
  return ok({ created: data?.length ?? 0, ids: (data ?? []).map((d) => d.id) });
});
