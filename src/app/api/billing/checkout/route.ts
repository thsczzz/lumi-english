import { z } from "zod";
import { handler, ok, parseBody, HttpError } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { getUser } from "@/server/auth";
import { env } from "@/server/env";
import { createAdminClient } from "@/server/supabase/server";
import { checkoutUrl, DEFAULT_CHECKOUTS } from "@/lib/cakto";

const Body = z.object({ plan: z.string().min(1).max(40).default("premium") });

/**
 * Devolve o link do checkout da Cakto do plano escolhido, já marcado com o
 * usuário para o webhook saber quem pagou. Veja docs/PAGAMENTOS.md.
 */
export const POST = handler("billing.checkout", async (req) => {
  const profile = await requireApiProfile();
  const user = await getUser();
  const { plan } = await parseBody(req, Body);
  const { data } = await createAdminClient().from("plans").select("checkout_url").eq("id", plan).eq("is_active", true).neq("id", "free").maybeSingle();
  if (!data) throw new HttpError(404, "Plano não encontrado.");
  const base = data.checkout_url || DEFAULT_CHECKOUTS[plan];
  if (!base) throw new HttpError(503, "Este plano ainda não tem link de pagamento.", "billing_not_configured");
  return ok({ url: await checkoutUrl(base, profile.id, user?.email ?? null, env.supabaseServiceKey) });
});
