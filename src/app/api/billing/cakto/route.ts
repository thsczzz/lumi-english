import { NextResponse } from "next/server";
import { createAdminClient } from "@/server/supabase/server";
import { clearPlanCache } from "@/server/plans";
import { env } from "@/server/env";
import { log } from "@/server/log";
import { parseOffer } from "@/lib/launch";
import { caktoAction, PAID_PERIOD_DAYS, readCallback, resolveCaktoPlan, verifyCaktoWebhook, type SellablePlan } from "@/lib/cakto";

type CaktoPayload = {
  secret?: unknown;
  event?: unknown;
  data?: {
    id?: unknown;
    refId?: unknown;
    status?: unknown;
    callback?: unknown;
    customer?: { email?: unknown } | null;
    customerEmail?: unknown;
    offer?: { id?: unknown; name?: unknown; price?: unknown } | null;
  } | null;
};

/**
 * Webhook da Cakto (Integrações > Webhooks, URL: <site>/api/billing/cakto).
 * Libera o plano comprado (Premium ou Max) quando o pagamento é aprovado/renovado e tira no reembolso/chargeback.
 * Sempre responde 2xx para eventos autênticos (a Cakto não reenvia respostas de erro).
 */
export async function POST(req: Request) {
  const secret = process.env.CAKTO_WEBHOOK_SECRET;
  if (!secret) {
    log.error("billing.cakto", { message: "CAKTO_WEBHOOK_SECRET não configurado" });
    return NextResponse.json({ error: "Webhook não configurado." }, { status: 503 });
  }

  const rawBody = await req.text();
  let body: CaktoPayload;
  try {
    body = JSON.parse(rawBody) as CaktoPayload;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const authentic = await verifyCaktoWebhook({
    rawBody,
    signature: req.headers.get("x-cakto-signature"),
    timestamp: req.headers.get("x-cakto-timestamp"),
    bodySecret: body.secret,
    secret,
  });
  if (!authentic) return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });

  const event = typeof body.event === "string" ? body.event : "";
  const data = body.data ?? {};
  const orderId = typeof data.id === "string" || typeof data.id === "number" ? String(data.id) : null;
  const emailRaw = data.customer?.email ?? data.customerEmail;
  const email = typeof emailRaw === "string" ? emailRaw.trim().toLowerCase() : null;
  const action = caktoAction(event);
  const db = createAdminClient();

  // 1) Pelo token que o botão "Assinar" coloca no link; 2) pelo e-mail da compra.
  let userId = await readCallback(data.callback, env.supabaseServiceKey);
  if (!userId && email) {
    const { data: found } = await db.rpc("user_id_by_email", { p_email: email });
    userId = (found as string | null) ?? null;
  }

  const [{ data: plans }, { data: launchRow }] = await Promise.all([
    db.from("plans").select("id,name,price_cents,checkout_url,sort_order").eq("is_active", true).neq("id", "free"),
    db.from("app_settings").select("value").eq("key", "launch_offer").maybeSingle(),
  ]);
  // Ofertas de preço de fundador também identificam o plano (mesmo que a oferta já tenha sido desligada).
  const founder: SellablePlan[] = Object.entries(parseOffer(launchRow?.value).plans).flatMap(([id, o]) => {
    const p = (plans ?? []).find((x) => x.id === id);
    return p ? [{ id, name: p.name, price_cents: o.price_cents, checkout_url: o.checkout_url }] : [];
  });
  const planId = resolveCaktoPlan(data.offer, [...((plans ?? []) as SellablePlan[]), ...founder]);
  const rank = (id: string | null | undefined) => (plans ?? []).find((p) => p.id === id)?.sort_order ?? -1;

  if (userId && planId && action !== "ignore") {
    const { data: sub } = await db.from("subscriptions").select("plan_id,status,provider,current_period_end").eq("user_id", userId).maybeSingle();
    const currentEnd = sub?.current_period_end ? new Date(sub.current_period_end).getTime() : 0;
    const currentActive = sub && ["active", "trialing"].includes(sub.status) && currentEnd > Date.now();
    if (action === "activate") {
      // Renovação de um plano menor enquanto um maior está ativo (ex.: esqueceu de cancelar o Premium ao ir para o Max): não rebaixa.
      if (currentActive && rank(sub!.plan_id) > rank(planId)) {
        log.info("billing.cakto", { event, orderId, kept: sub!.plan_id, bought: planId });
      } else {
        const paidUntil = Date.now() + PAID_PERIOD_DAYS * 86400_000;
        const end = new Date(Math.max(paidUntil, sub?.plan_id === planId ? currentEnd : 0)).toISOString();
        const { error } = await db.from("subscriptions").upsert(
          { user_id: userId, plan_id: planId, status: "active", provider: "cakto", provider_reference: orderId, current_period_end: end },
          { onConflict: "user_id" },
        );
        if (error) {
          log.error("billing.cakto", { event, orderId, message: error.message });
          return NextResponse.json({ error: "Falha ao ativar." }, { status: 500 });
        }
      }
    } else if (action === "revoke" && sub?.provider === "cakto" && sub.plan_id === planId) {
      await db.from("subscriptions").update({ status: "canceled", current_period_end: new Date().toISOString() }).eq("user_id", userId);
    }
    clearPlanCache();
  }

  const id = `${event}:${orderId ?? `${email}:${Date.now()}`}`;
  await db.from("billing_events").upsert(
    { id, provider: "cakto", event, order_id: orderId, user_id: userId, plan_id: planId, customer_email: email, status: typeof data.status === "string" ? data.status : null, payload: { ...body, secret: undefined } },
    { onConflict: "id", ignoreDuplicates: true },
  );
  log.info("billing.cakto", { event, orderId, action, matched: Boolean(userId) });
  return NextResponse.json({ ok: true, matched: Boolean(userId), plan: planId, action });
}
