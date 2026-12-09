/** Lançamento: lista de espera, funil, oferta de fundador e painel do admin. */
import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, BASE, call, createUser, type TestUser } from "./helpers";

let boss: TestUser;
let buyer: TestUser;
const email = `lista-${Date.now()}@example.test`;
const vid = `vid-${Date.now()}`;
const OFFER = {
  enabled: true, title: "Preço de fundador", text: "", spots_total: 30, ends_at: null,
  plans: { premium: { price_cents: 1990, checkout_url: "https://pay.cakto.com.br/fundprm" }, max: { price_cents: 2490, checkout_url: "https://pay.cakto.com.br/fundmax" } },
};

beforeAll(async () => {
  boss = await createUser("lanc-admin");
  buyer = await createUser("lanc-buyer");
  await admin.from("users_profiles").update({ is_admin: true, onboarding_completed: true }).eq("id", boss.id);
  await admin.from("users_profiles").update({ onboarding_completed: true }).eq("id", buyer.id);
});
afterAll(async () => {
  await admin.from("app_settings").update({ value: { enabled: false } }).eq("key", "launch_offer");
  await admin.from("waitlist").delete().eq("email", email);
  await admin.from("funnel_events").delete().eq("visitor", vid);
  await admin.auth.admin.deleteUser(boss.id);
  await admin.auth.admin.deleteUser(buyer.id);
});

describe("lançamento", () => {
  it("conta a visita e guarda a origem", async () => {
    const r = await call(null, "POST", "/api/track", { event: "landing_view", ref: "Instagram", visitor: vid });
    expect(r.status).toBe(200);
    const { data } = await admin.from("funnel_events").select("event,ref").eq("visitor", vid);
    expect(data).toEqual([{ event: "landing_view", ref: "instagram" }]);
    expect((await call(null, "POST", "/api/track", { event: "signup" })).status).toBe(400);
  });

  it("entra na lista de espera sem duplicar e com a origem do cookie", async () => {
    const send = (body: object) => fetch(BASE + "/api/waitlist", { method: "POST", headers: { "content-type": "application/json", cookie: `lumi_ref=whatsapp; lumi_vid=${vid}` }, body: JSON.stringify(body) });
    expect((await send({ email: "invalido", services: [] })).status).toBe(400);
    expect((await send({ email, name: "Ana", whatsapp: "(11) 91234-5678", services: ["netflix", "prime"] })).status).toBe(200);
    const again = await send({ email: email.toUpperCase(), services: ["netflix"] });
    expect(await again.json()).toMatchObject({ already: true });
    const { data } = await admin.from("waitlist").select("name,services,ref").eq("email", email);
    expect(data).toEqual([{ name: "Ana", services: ["netflix", "prime"], ref: "whatsapp" }]);
  });

  it("só o admin salva a oferta e baixa a lista", async () => {
    expect((await call(buyer, "PUT", "/api/admin/launch", OFFER)).status).toBe(403);
    expect((await call(boss, "PUT", "/api/admin/launch", { ...OFFER, plans: { premium: { price_cents: 1990, checkout_url: "http://x" } } })).status).toBe(400);
    expect((await call(boss, "PUT", "/api/admin/launch", OFFER)).status).toBe(200);
    const csv = await fetch(BASE + "/api/admin/waitlist", { headers: { cookie: boss.cookie } });
    expect(csv.headers.get("content-type")).toContain("text/csv");
    expect(await csv.text()).toContain(email);
    expect((await fetch(BASE + "/api/admin/waitlist", { headers: { cookie: buyer.cookie } })).status).toBe(403);
  });

  it("com a oferta ligada, o checkout usa o link de fundador e o webhook reconhece o plano", async () => {
    const r = await call<{ url: string }>(buyer, "POST", "/api/billing/checkout", { plan: "max" });
    expect(new URL(r.body.url).pathname).toBe("/fundmax");
    const { count } = await admin.from("funnel_events").select("id", { count: "exact", head: true }).eq("user_id", buyer.id).eq("event", "checkout_click");
    expect(count).toBe(1);
    const raw = JSON.stringify({ event: "purchase_approved", data: { id: `o-${Date.now()}-f`, status: "paid", callback: new URL(r.body.url).searchParams.get("callback"), offer: { id: "fundmax", name: "APP ENG Fundador", price: 24.9 } } });
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = "v1=" + createHmac("sha256", process.env.CAKTO_WEBHOOK_SECRET!).update(`${ts}.${raw}`).digest("hex");
    const w = await fetch(BASE + "/api/billing/cakto", { method: "POST", headers: { "content-type": "application/json", "x-cakto-signature": sig, "x-cakto-timestamp": ts }, body: raw });
    expect(await w.json()).toMatchObject({ plan: "max", matched: true });
  });

  it("página inicial mostra o preço de fundador e o admin vê o funil", async () => {
    const home = await (await fetch(BASE + "/")).text();
    expect(home).toContain("já assiste");
    expect(home).toContain("R$ 19,90");
    expect(home).toContain("Quero testar primeiro");
    const page = await fetch(BASE + "/admin/lancamento?periodo=tudo", { headers: { cookie: boss.cookie } });
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain("Validação do lançamento");
    expect(html).toContain(email);
  });
});
