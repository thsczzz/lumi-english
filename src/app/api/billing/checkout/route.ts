import { handler, HttpError } from "@/server/http";
import { requireApiProfile } from "@/server/profile";

/**
 * Ponto de integração do gateway de pagamento (Stripe, Mercado Pago...).
 * Ainda NÃO integrado: responde 501 de forma explícita. Veja docs/PAGAMENTOS.md.
 */
export const POST = handler("billing.checkout", async () => {
  await requireApiProfile();
  throw new HttpError(501, "Pagamentos ainda não estão disponíveis. O plano Premium será liberado em breve.", "billing_not_configured");
});
