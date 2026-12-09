import { handler, ok, parseBody, requireApiAdmin } from "@/server/http";
import { createAdminClient } from "@/server/supabase/server";
import { LaunchOfferSchema } from "@/lib/launch";

/** Salva a oferta de lançamento (preço de fundador). */
export const PUT = handler("admin.launch", async (req) => {
  await requireApiAdmin();
  const offer = await parseBody(req, LaunchOfferSchema);
  await createAdminClient().from("app_settings").upsert({ key: "launch_offer", value: offer, updated_at: new Date().toISOString() });
  return ok({ saved: true });
});
