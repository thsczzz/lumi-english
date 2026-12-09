import { describe, expect, it } from "vitest";
import { cleanRef, offerActive, parseOffer, spotsLeft, OFF } from "@/lib/launch";
import { computeFunnel, rate } from "@/lib/funnel";
import { resolveCaktoPlan } from "@/lib/cakto";

const offer = parseOffer({
  enabled: true, title: "Preço de fundador", text: "", spots_total: 30, ends_at: null,
  plans: { premium: { price_cents: 1990, checkout_url: "https://pay.cakto.com.br/fund01" } },
});

describe("oferta de lançamento", () => {
  it("valida e cai para desligada quando inválida", () => {
    expect(parseOffer({ enabled: true, plans: { premium: { price_cents: 1990, checkout_url: "javascript:alert(1)" } } })).toEqual(OFF);
    expect(parseOffer(null)).toEqual(OFF);
    expect(offer.enabled).toBe(true);
  });
  it("desliga sem vagas, vencida ou sem planos", () => {
    expect(offerActive(offer, 0)).toBe(true);
    expect(offerActive(offer, 30)).toBe(false);
    expect(spotsLeft(offer, 12)).toBe(18);
    expect(offerActive({ ...offer, ends_at: "2026-01-01" }, 0, new Date("2026-01-02T12:00:00Z"))).toBe(false);
    expect(offerActive({ ...offer, ends_at: "2026-01-01" }, 0, new Date("2026-01-01T20:00:00Z"))).toBe(true);
    expect(offerActive({ ...offer, plans: {} }, 0)).toBe(false);
  });
  it("limpa a origem do link", () => {
    expect(cleanRef(" Instagram ")).toBe("instagram");
    expect(cleanRef("<script>")).toBe("script");
    expect(cleanRef("")).toBeNull();
    expect(cleanRef(1)).toBeNull();
  });
  it("oferta de fundador identifica o plano no webhook", () => {
    const plans = [
      { id: "premium", name: "Premium", price_cents: 2990, checkout_url: "https://pay.cakto.com.br/33gc4sm_1439652" },
      { id: "max", name: "Max", price_cents: 3990, checkout_url: "https://pay.cakto.com.br/xiafcps" },
      { id: "max", name: "Max", price_cents: 2490, checkout_url: "https://pay.cakto.com.br/maxfund" },
    ];
    expect(resolveCaktoPlan({ id: "maxfund", name: "APP ENG Fundador Max", price: 24.9 }, plans)).toBe("max");
    expect(resolveCaktoPlan({ id: "zzz", name: "Outra", price: 24.9 }, plans)).toBe("max");
  });
});

describe("funil", () => {
  it("conta pessoas, não cliques, e atribui pagamento à origem do cadastro", () => {
    const f = computeFunnel([
      { event: "landing_view", visitor: "v1", ref: "instagram", user_id: null },
      { event: "landing_view", visitor: "v1", ref: "instagram", user_id: null },
      { event: "landing_view", visitor: "v2", ref: null, user_id: null },
      { event: "waitlist_join", visitor: "v2", ref: null, user_id: null },
      { event: "signup", visitor: "v1", ref: "instagram", user_id: "u1" },
      { event: "checkout_click", visitor: "v1", ref: "instagram", user_id: "u1" },
      { event: "checkout_click", visitor: "v1", ref: "instagram", user_id: "u1" },
    ], [{ user_id: "u1", customer_email: "a@b.com" }, { user_id: "u1", customer_email: "a@b.com" }, { user_id: null, customer_email: "x@y.com" }]);
    expect(f).toMatchObject({ visitors: 2, waitlist: 1, signups: 1, checkout: 1, paid: 2 });
    expect(f.byRef.find((r) => r.ref === "instagram")).toMatchObject({ visitors: 1, signups: 1, paid: 1 });
    expect(f.byRef.find((r) => r.ref === "direto")).toMatchObject({ visitors: 1, waitlist: 1, paid: 1 });
    expect(rate(1, 4)).toBe("25%");
    expect(rate(1, 0)).toBe("—");
  });
});
