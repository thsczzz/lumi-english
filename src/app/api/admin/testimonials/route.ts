import { handler, ok, parseBody, requireApiAdmin } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { TestimonialsSchema } from "@/lib/sales";

/** Salva os depoimentos reais que aparecem na página inicial. Lista vazia esconde a seção. */
export const PUT = handler("admin.testimonials", async (req) => {
  await requireApiAdmin();
  const items = await parseBody(req, TestimonialsSchema);
  await createAdminClient().from("app_settings").upsert({ key: "testimonials", value: items, updated_at: new Date().toISOString() });
  return ok({ saved: true });
});
