import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { caktoAction, checkoutUrl, readCallback, signCallback, verifyCaktoWebhook, DEFAULT_CHECKOUTS, resolveCaktoPlan } from "@/lib/cakto";

const KEY = "chave-do-servidor";
const UID = "3f1c2b8e-1a2b-4c3d-8e9f-0123456789ab";

describe("callback do checkout", () => {
  it("volta o id do usuário só quando o token foi gerado pelo app", async () => {
    const token = await signCallback(UID, KEY);
    expect(await readCallback(token, KEY)).toBe(UID);
    expect(await readCallback(token, "outra-chave")).toBeNull();
    expect(await readCallback(`${UID}.${"0".repeat(32)}`, KEY)).toBeNull();
    expect(await readCallback(null, KEY)).toBeNull();
    expect(await readCallback("lixo", KEY)).toBeNull();
  });

  it("monta o link da Cakto com callback e e-mail", async () => {
    const u = new URL(await checkoutUrl(DEFAULT_CHECKOUTS.premium, UID, "a@b.com", KEY));
    expect(u.origin + u.pathname).toBe(DEFAULT_CHECKOUTS.premium);
    expect(await readCallback(u.searchParams.get("callback"), KEY)).toBe(UID);
    expect(u.searchParams.get("email")).toBe("a@b.com");
  });
});

describe("webhook da Cakto", () => {
  const secret = "segredo-webhook";
  const body = JSON.stringify({ event: "purchase_approved", data: { id: "1" } });
  const now = 1_800_000_000_000;
  const ts = String(now / 1000);
  const sig = "v1=" + createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");

  it("aceita assinatura válida e recente", async () => {
    expect(await verifyCaktoWebhook({ rawBody: body, signature: sig, timestamp: ts, bodySecret: undefined, secret, now })).toBe(true);
  });
  it("recusa assinatura errada, corpo alterado ou antiga", async () => {
    expect(await verifyCaktoWebhook({ rawBody: body + " ", signature: sig, timestamp: ts, bodySecret: undefined, secret, now })).toBe(false);
    expect(await verifyCaktoWebhook({ rawBody: body, signature: "v1=abc", timestamp: ts, bodySecret: undefined, secret, now })).toBe(false);
    expect(await verifyCaktoWebhook({ rawBody: body, signature: sig, timestamp: ts, bodySecret: undefined, secret, now: now + 600_000 })).toBe(false);
  });
  it("sem cabeçalho, confere o campo secret do corpo", async () => {
    expect(await verifyCaktoWebhook({ rawBody: body, signature: null, timestamp: null, bodySecret: secret, secret })).toBe(true);
    expect(await verifyCaktoWebhook({ rawBody: body, signature: null, timestamp: null, bodySecret: "x", secret })).toBe(false);
  });
  it("mapeia eventos para liberar, tirar ou ignorar", () => {
    expect(caktoAction("purchase_approved")).toBe("activate");
    expect(caktoAction("subscription_renewed")).toBe("activate");
    expect(caktoAction("refund")).toBe("revoke");
    expect(caktoAction("chargeback")).toBe("revoke");
    expect(caktoAction("subscription_canceled")).toBe("ignore");
    expect(caktoAction("pix_gerado")).toBe("ignore");
  });
});

describe("qual plano foi comprado", () => {
  const plans = [
    { id: "premium", name: "Premium", price_cents: 2990, checkout_url: DEFAULT_CHECKOUTS.premium },
    { id: "max", name: "Max", price_cents: 3990, checkout_url: DEFAULT_CHECKOUTS.max },
  ];
  it("pelo id da oferta (código do link)", () => {
    expect(resolveCaktoPlan({ id: "xiafcps" }, plans)).toBe("max");
    expect(resolveCaktoPlan({ id: "33gc4sm" }, plans)).toBe("premium");
    expect(resolveCaktoPlan({ id: "33gc4sm_1439652" }, plans)).toBe("premium");
  });
  it("pelo nome ou pelo preço da oferta", () => {
    expect(resolveCaktoPlan({ id: "outro", name: "APP ENG Max" }, plans)).toBe("max");
    expect(resolveCaktoPlan({ name: "APP ENG", price: 39.9 }, plans)).toBe("max");
    expect(resolveCaktoPlan({ name: "APP ENG", price: 29.9 }, plans)).toBe("premium");
  });
  it("sem pista, fica com o mais barato", () => {
    expect(resolveCaktoPlan(null, plans)).toBe("premium");
    expect(resolveCaktoPlan(null, [])).toBeNull();
  });
});
