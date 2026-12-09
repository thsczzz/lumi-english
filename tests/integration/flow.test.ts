/**
 * Fluxo completo contra o Supabase local + app rodando.
 * Cobre: cadastro (gatilho de perfil/plano), RLS, proteção do admin, contagem de tempo efetivo,
 * pausa no intervalo, idempotência, perguntas cadastradas por trecho, respostas, XP,
 * glossário, vocabulário + revisão espaçada, limites do plano e vídeo sem perguntas.
 * Sem plano gratuito: só estuda quem assinou (webhook da Cakto). O app de teste
 * precisa rodar com CAKTO_WEBHOOK_SECRET=segredo-de-teste.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { admin, call, createUser, sleep, type TestUser } from "./helpers";

let a: TestUser;
let b: TestUser;
let videoId: string;
const INTERVAL = 30; // mínimo aceito pelo servidor
let oldInterval: unknown;
let oldActLimit: number | null | undefined;
const WEBHOOK_SECRET = process.env.CAKTO_WEBHOOK_SECRET ?? "segredo-de-teste";

beforeAll(async () => {
  const { data: s } = await admin.from("app_settings").select("value").eq("key", "checkpoint_interval_seconds").single();
  oldInterval = s?.value;
  await admin.from("app_settings").upsert({ key: "checkpoint_interval_seconds", value: INTERVAL });
  const { data: v } = await admin.from("videos").select("id").eq("slug", "tears-of-steel").single();
  if (!v) throw new Error("Rode `npm run catalog:import` antes dos testes de integração.");
  videoId = v.id;
  [a, b] = await Promise.all([createUser("ana"), createUser("bruno")]);
});

afterAll(async () => {
  await admin.from("app_settings").upsert({ key: "checkpoint_interval_seconds", value: oldInterval ?? 300 });
  if (oldActLimit !== undefined) await admin.from("usage_limits").update({ daily_limit: oldActLimit }).eq("plan_id", "max").eq("metric", "activities");
  for (const u of [a, b]) if (u) await admin.auth.admin.deleteUser(u.id);
});

describe("cadastro e segurança", () => {
  it("cria perfil sem assinatura automaticamente", async () => {
    const { data: p } = await admin.from("users_profiles").select("full_name, is_admin, xp").eq("id", a.id).single();
    expect(p).toMatchObject({ full_name: "ana", is_admin: false, xp: 0 });
    const { data: s } = await admin.from("subscriptions").select("plan_id").eq("user_id", a.id).single();
    expect(s?.plan_id).toBe("free");
  });

  it("aluno não consegue se promover a admin nem alterar XP", async () => {
    await a.db.from("users_profiles").update({ is_admin: true, xp: 99999, full_name: "Ana Maria" }).eq("id", a.id);
    const { data: p } = await admin.from("users_profiles").select("full_name, is_admin, xp").eq("id", a.id).single();
    expect(p).toMatchObject({ is_admin: false, xp: 0 });
  });

  it("rotas de admin recusam aluno e visitante", async () => {
    expect((await call(a, "PUT", "/api/admin/settings", { checkpoint_interval_seconds: 60, questions_min: 3, questions_max: 5, level_change_min_answers: 30 })).status).toBe(403);
    expect((await call(null, "POST", "/api/admin/videos", {})).status).toBe(401);
  });

  it("páginas protegidas redirecionam visitante para o login", async () => {
    const res = await fetch("http://127.0.0.1:3100/dashboard", { redirect: "manual" });
    expect([302, 303, 307, 308]).toContain(res.status);
    expect(res.headers.get("location")).toContain("/entrar");
  });

  it("onboarding define o nível", async () => {
    for (const u of [a, b]) expect((await call(u, "POST", "/api/onboarding/level", { level: "B1", dailyGoal: 15 })).status).toBe(200);
  });

  it("sem assinatura: estudo bloqueado e páginas mandam para /planos", async () => {
    const r = await call<{ code: string }>(a, "POST", "/api/watch/session", { videoId });
    expect(r.status).toBe(402);
    expect(r.body.code).toBe("subscription_required");
    // A página já começou a ser enviada: o redirecionamento vai no corpo (o navegador segue sozinho).
    const res = await fetch("http://127.0.0.1:3100/dashboard", { redirect: "manual", headers: { cookie: a.cookie } });
    expect(res.headers.get("location") ?? (await res.text())).toContain("/planos");
    expect((await fetch("http://127.0.0.1:3100/planos", { headers: { cookie: a.cookie } })).status).toBe(200);
  });

  it("checkout devolve o link da Cakto marcado com o usuário", async () => {
    const r = await call<{ url: string }>(a, "POST", "/api/billing/checkout", { plan: "premium" });
    expect(r.status).toBe(200);
    const u = new URL(r.body.url);
    expect(u.hostname).toBe("pay.cakto.com.br");
    expect(u.pathname).toBe("/33gc4sm_1439652");
    expect(new URL((await call<{ url: string }>(a, "POST", "/api/billing/checkout", { plan: "max" })).body.url).pathname).toBe("/xiafcps");
    expect((await call(a, "POST", "/api/billing/checkout", { plan: "free" })).status).toBe(404);
    expect(u.searchParams.get("callback")).toMatch(new RegExp(`^${a.id}\\.`));
  });

  it("webhook da Cakto libera o plano comprado (pelo callback e pelo e-mail) e recusa assinatura falsa", async () => {
    const { body: ck } = await call<{ url: string }>(a, "POST", "/api/billing/checkout", { plan: "premium" });
    const callback = new URL(ck.url).searchParams.get("callback");
    const send = async (payload: object, secret = WEBHOOK_SECRET) => {
      const raw = JSON.stringify(payload);
      const ts = String(Math.floor(Date.now() / 1000));
      const sig = "v1=" + createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");
      return fetch("http://127.0.0.1:3100/api/billing/cakto", { method: "POST", headers: { "content-type": "application/json", "x-cakto-signature": sig, "x-cakto-timestamp": ts }, body: raw });
    };
    const order = (id: string, extra: object) => ({ event: "purchase_approved", data: { id, status: "paid", customer: { email: "outro@example.test" }, ...extra } });
    expect((await send(order(`o-${Date.now()}-x`, { callback }), "segredo-errado")).status).toBe(401);
    expect((await send(order(`o-${Date.now()}-a`, { callback, offer: { id: "33gc4sm", name: "APP ENG", price: 29.9 } }))).status).toBe(200);
    expect((await send(order(`o-${Date.now()}-b`, { customer: { email: b.email.toUpperCase() }, offer: { id: "xiafcps", name: "APP ENG Max", price: 39.9 } }))).status).toBe(200);
    const planOf = async (u: TestUser) => (await admin.from("subscriptions").select("plan_id,status,provider,current_period_end").eq("user_id", u.id).single()).data!;
    for (const [u, plan] of [[a, "premium"], [b, "max"]] as const) {
      const s = await planOf(u);
      expect(s).toMatchObject({ plan_id: plan, status: "active", provider: "cakto" });
      expect(new Date(s.current_period_end).getTime()).toBeGreaterThan(Date.now() + 30 * 86400_000);
    }
    // Renovação de um Premium esquecido não rebaixa quem já está no Max
    expect((await send({ event: "subscription_renewed", data: { id: `o-${Date.now()}-c`, customer: { email: b.email }, offer: { id: "33gc4sm" } } })).status).toBe(200);
    expect((await planOf(b)).plan_id).toBe("max");
  });
});

describe("tempo efetivo e pausa a cada intervalo", () => {
  let sessionId: string;
  let activityId: string;

  it("não credita mais tempo do que o relógio permite (pular/forjar não conta)", async () => {
    const s = await call<{ sessionId: string; intervalSeconds: number }>(a, "POST", "/api/watch/session", { videoId });
    expect(s.status).toBe(200);
    expect(s.body.intervalSeconds).toBe(INTERVAL);
    sessionId = s.body.sessionId;
    // Afirma ter assistido 0–600s imediatamente: servidor limita a ~4s (folga do relógio)
    const h = await call<{ credited: number; creditedSinceCheckpoint: number; activity: unknown }>(a, "POST", "/api/watch/heartbeat", { sessionId, seq: 1, ranges: [[0, 600]], position: 600 });
    expect(h.status).toBe(200);
    expect(h.body.credited).toBeLessThanOrEqual(5);
    expect(h.body.activity).toBeNull();
  });

  it("batimento repetido (mesmo seq) é ignorado", async () => {
    const h = await call<{ accepted: boolean; credited: number }>(a, "POST", "/api/watch/heartbeat", { sessionId, seq: 1, ranges: [[4, 10]], position: 10 });
    expect(h.body.accepted).toBe(false);
    expect(h.body.credited).toBe(0);
  });

  it("ao completar o intervalo cria exatamente uma atividade", async () => {
    await sleep(14000); // 14s de relógio → até 32s de crédito (2x + folga)
    const h = await call<{ activity: { id: string; status: string; resumePosition: number } | null; creditedSinceCheckpoint: number }>(a, "POST", "/api/watch/heartbeat", { sessionId, seq: 2, ranges: [[4, 34]], position: 34 });
    expect(h.status).toBe(200);
    expect(h.body.activity).not.toBeNull();
    activityId = h.body.activity!.id;
    expect(h.body.activity!.resumePosition).toBeGreaterThan(0);
    // Recarregar a página (nova sessão) devolve a mesma atividade pendente
    const s2 = await call<{ sessionId: string; openActivity: { id: string } | null }>(a, "POST", "/api/watch/session", { videoId });
    expect(s2.body.openActivity?.id).toBe(activityId);
    // Sessão antiga foi encerrada (outra aba)
    const old = await call(a, "POST", "/api/watch/heartbeat", { sessionId, seq: 3, ranges: [[34, 35]], position: 35 });
    expect(old.status).toBe(409);
    const { count } = await admin.from("learning_activities").select("id", { count: "exact", head: true }).eq("user_id", a.id);
    expect(count).toBe(1);
  });

  it("outro usuário não acessa a atividade", async () => {
    expect((await call(b, "GET", `/api/activities/${activityId}`)).status).toBe(404);
    const { data } = await b.db.from("learning_activities").select("id").eq("id", activityId);
    expect(data ?? []).toHaveLength(0);
  });

  it("monta as perguntas cadastradas do trecho, sem expor as respostas antes de responder", async () => {
    const g = await call<{ status: string }>(a, "POST", `/api/activities/${activityId}/generate`);
    expect(g.status).toBe(200);
    expect(g.body.status).toBe("ready");
    const again = await call<{ status: string }>(a, "POST", `/api/activities/${activityId}/generate`);
    expect(again.body.status).toBe("ready"); // não monta de novo
    const act = await call<{ questions: { id: string; options: string[]; answer: unknown; quoteTime: number }[] }>(a, "GET", `/api/activities/${activityId}`);
    // Pausa em ~34 s: só entram as perguntas cadastradas até esse ponto (27 s e 32 s no Tears of Steel)
    expect(act.body.questions.map((q) => q.quoteTime)).toEqual([27, 32]);
    for (const q of act.body.questions) { expect(q.answer).toBeNull(); expect(q.options.length).toBeGreaterThanOrEqual(2); }
    const { data: leaked } = await a.db.from("generated_questions").select("correct_index").eq("activity_id", activityId);
    expect(leaked ?? []).toHaveLength(0);
    const { data: bank } = await a.db.from("video_questions").select("correct_index").eq("video_id", videoId);
    expect(bank ?? []).toHaveLength(0); // banco de perguntas também é protegido
  });

  it("responde, recebe correção em português, ganha XP e conclui", async () => {
    const act = await call<{ questions: { id: string }[] }>(a, "GET", `/api/activities/${activityId}`);
    let xp = 0;
    for (const q of act.body.questions) {
      const r = await call<{ isCorrect: boolean; correctIndex: number; explanation: string; xp: number }>(a, "POST", `/api/activities/${activityId}/answer`, { questionId: q.id, selectedIndex: 0 });
      expect(r.status).toBe(200);
      expect(r.body.explanation.length).toBeGreaterThan(5);
      xp += r.body.xp;
      const dup = await call<{ xp: number }>(a, "POST", `/api/activities/${activityId}/answer`, { questionId: q.id, selectedIndex: 1 });
      expect(dup.body.xp).toBe(0); // sem XP duplicado
    }
    const c = await call<{ activity: { status: string; xpAwarded: number; feedback: unknown } }>(a, "POST", `/api/activities/${activityId}/complete`);
    expect(c.status).toBe(200);
    expect(c.body.activity.status).toBe("completed");
    const { data: p } = await admin.from("users_profiles").select("xp, current_streak").eq("id", a.id).single();
    expect(p!.xp).toBeGreaterThanOrEqual(xp + 20);
    expect(p!.current_streak).toBe(1);
    const { data: stats } = await admin.from("user_skill_stats").select("skill, attempts").eq("user_id", a.id);
    expect((stats ?? []).reduce((s, r) => s + r.attempts, 0)).toBe(act.body.questions.length);
  });
});

describe("glossário, vocabulário e limites", () => {
  let wordId: string;

  it("glossário do vídeo é público para alunos e protegido para escrita", async () => {
    const { data } = await a.db.from("video_glossary").select("term, translation").eq("video_id", videoId);
    expect((data ?? []).length).toBeGreaterThan(3);
    const { error } = await a.db.from("video_glossary").insert({ video_id: videoId, term: "hack", translation: "x" });
    expect(error).not.toBeNull();
  });

  it("salva palavra do glossário em Minhas palavras, sem duplicar", async () => {
    const s = await call<{ alreadySaved: boolean }>(a, "POST", "/api/vocabulary", { term: "freaked out", translation: "apavorado", source_video_id: videoId, source_quote: "I'm freaked out!" });
    expect(s.body.alreadySaved).toBe(false);
    const again = await call<{ alreadySaved: boolean }>(a, "POST", "/api/vocabulary", { term: "Freaked out ", translation: "apavorado" });
    expect(again.body.alreadySaved).toBe(true);
    const { data } = await a.db.from("saved_vocabulary").select("id").eq("user_id", a.id);
    expect(data).toHaveLength(1);
    wordId = data![0].id;
    const { data: other } = await b.db.from("saved_vocabulary").select("id");
    expect(other ?? []).toHaveLength(0);
  });

  it("revisão espaçada agenda a próxima data", async () => {
    const r = await call<{ intervalDays: number; dueAt: string }>(a, "POST", `/api/vocabulary/${wordId}/review`, { grade: 4 });
    expect(r.status).toBe(200);
    expect(r.body.intervalDays).toBe(1);
    expect(new Date(r.body.dueAt).getTime()).toBeGreaterThan(Date.now() + 20 * 3600_000);
    const r2 = await call<{ intervalDays: number }>(a, "POST", `/api/vocabulary/${wordId}/review`, { grade: 4 });
    expect(r2.body.intervalDays).toBeGreaterThanOrEqual(3);
    expect((await call(b, "POST", `/api/vocabulary/${wordId}/review`, { grade: 4 })).status).toBe(404);
  });

  it("respeita o limite diário de atividades do plano (configurável no banco)", async () => {
    const { data: l } = await admin.from("usage_limits").select("daily_limit").eq("plan_id", "max").eq("metric", "activities").single();
    oldActLimit = l?.daily_limit ?? null;
    await admin.from("usage_limits").update({ daily_limit: 0 }).eq("plan_id", "max").eq("metric", "activities");
    // Bruno assiste até a primeira pausa
    const s = await call<{ sessionId: string }>(b, "POST", "/api/watch/session", { videoId });
    await call(b, "POST", "/api/watch/heartbeat", { sessionId: s.body.sessionId, seq: 1, ranges: [[0, 4]], position: 4 });
    await sleep(14000);
    const h = await call<{ activity: { id: string } | null }>(b, "POST", "/api/watch/heartbeat", { sessionId: s.body.sessionId, seq: 2, ranges: [[4, 34]], position: 34 });
    expect(h.body.activity).not.toBeNull();
    const r = await call<{ code: string }>(b, "POST", `/api/activities/${h.body.activity!.id}/generate`);
    expect(r.status).toBe(402);
    expect(r.body.code).toBe("limit_reached");
    // Pode pular e continuar assistindo
    expect((await call(b, "POST", `/api/activities/${h.body.activity!.id}/skip`)).status).toBe(200);
  });
});

describe("vídeo sem perguntas", () => {
  it("não pausa quando não há perguntas cadastradas", async () => {
    const { data: v } = await admin.from("videos").select("id").eq("slug", "elephants-dream").single();
    await admin.from("video_questions").update({ is_active: false }).eq("video_id", v!.id);
    try {
      const s = await call<{ sessionId: string }>(a, "POST", "/api/watch/session", { videoId: v!.id });
      await call(a, "POST", "/api/watch/heartbeat", { sessionId: s.body.sessionId, seq: 1, ranges: [[0, 4]], position: 4 });
      await sleep(14000);
      const h = await call<{ activity: unknown; creditedSinceCheckpoint: number }>(a, "POST", "/api/watch/heartbeat", { sessionId: s.body.sessionId, seq: 2, ranges: [[4, 34]], position: 34 });
      expect(h.status).toBe(200);
      expect(h.body.activity).toBeNull();
    } finally {
      await admin.from("video_questions").update({ is_active: true }).eq("video_id", v!.id);
    }
  });
});
