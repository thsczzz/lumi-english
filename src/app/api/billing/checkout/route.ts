import { z } from "zod";
import { handler, ok, parseBody, HttpError } from "@/server/http";
import { requireApiProfile } from "@/server/profile";
import { getUser } from "@/server/auth";
import { env } from "@/server/env";
import { createAdminClient } from "@/server/supabase/server";
import { checkoutUrl, DEFAULT_CHECKOUTS } from "@/lib/cakto";
import { getLaunchState, track } from "@/server/launch";

const Body = z.object({ plan: z.string().min(1).max(40).default("premium") });

/**
 * Devolve o link do checkout da Cakto do plano escolhido, já marcado com o
 * usuário para o webhook saber quem pagou. Veja docs/PAGAMENTOS.md.
 */
export const POST = handler("billing.checkout", async (req) => {
  const profile = await requireApiProfile();
  const user = await getUser();
  const { plan } = await parseBody(req, Body);
  const [{ data }, launch] = await Promise.all([createAdminClient().from("plans").select("checkout_url").eq("id", plan).eq("is_active", true).neq("id", "free").maybeSingle(), getLaunchState()]);
  if (!data) throw new HttpError(404, "Plano não encontrado.");
  // Preço de fundador: enquanto a oferta vale, o botão leva para a oferta especial da Cakto.
  const founder = launch.active ? launch.offer.plans[plan]?.checkout_url : null;
  const base = founder || data.checkout_url || DEFAULT_CHECKOUTS[plan];
  if (!base) throw new HttpError(503, "Este plano ainda não tem link de pagamento.", "billing_not_configured");
  await track("checkout_click", { userId: profile.id, planId: plan });
  return ok({ url: await checkoutUrl(base, profile.id, user?.email ?? null, env.supabaseServiceKey) });
});
