/** Painel administrativo: CRUD de conteúdo, regra de licença para publicar, legendas e planos. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, call, createUser, type TestUser } from "./helpers";

let boss: TestUser;
let videoId: string;
const slug = `teste-admin-${Date.now()}`;

beforeAll(async () => {
  boss = await createUser("admin");
  await admin.from("users_profiles").update({ is_admin: true, onboarding_completed: true }).eq("id", boss.id);
});
afterAll(async () => {
  if (videoId) await admin.from("videos").delete().eq("id", videoId);
  await admin.auth.admin.deleteUser(boss.id);
});

const base = { slug, title: "Vídeo de teste", description: "", kind: "short", cefr_level: "A2", difficulty: 2, duration_seconds: 60, audio_language: "en" };

describe("admin", () => {
  it("não publica sem licença e origem", async () => {
    const r = await call<{ error: string }>(boss, "POST", "/api/admin/videos", { ...base, is_published: true });
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/licença/);
  });

  it("cria rascunho, envia legenda SRT e publica com licença", async () => {
    const c = await call<{ id: string }>(boss, "POST", "/api/admin/videos", base);
    expect(c.status).toBe(200);
    videoId = c.body.id;
    const srt = "1\n00:00:01,000 --> 00:00:03,500\nHello there!\n\n2\n00:00:04,000 --> 00:00:06,000\nHow are you today?\n";
    const s = await call<{ cueCount: number }>(boss, "POST", `/api/admin/videos/${videoId}/subtitles`, { language: "en", label: "English", content: srt });
    expect(s.body.cueCount).toBe(2);
    const { data: sub } = await admin.from("subtitles").select("content_vtt").eq("video_id", videoId).single();
    expect(sub!.content_vtt.startsWith("WEBVTT")).toBe(true);
    const u = await call(boss, "PUT", `/api/admin/videos/${videoId}`, { ...base, is_published: true, video_url: "https://example.org/v.webm", source_url: "https://example.org", source_name: "Teste", license: "CC BY 4.0" });
    expect(u.status).toBe(200);
    const { data: v } = await admin.from("videos").select("is_published, license").eq("id", videoId).single();
    expect(v).toMatchObject({ is_published: true, license: "CC BY 4.0" });
  });

  it("bloqueia importação de legenda de endereço interno (SSRF)", async () => {
    const r = await call(boss, "POST", `/api/admin/videos/${videoId}/subtitles`, { language: "pt", label: "PT", url: "https://127.0.0.1/x.vtt" });
    expect(r.status).toBe(400);
  });

  it("slug duplicado retorna 409", async () => {
    expect((await call(boss, "POST", "/api/admin/videos", base)).status).toBe(409);
  });

  it("altera configurações e limites do plano", async () => {
    const { data: before } = await admin.from("usage_limits").select("daily_limit").eq("plan_id", "premium").eq("metric", "chat_messages").single();
    const { data: plan } = await admin.from("plans").select("*").eq("id", "premium").single();
    const r = await call(boss, "PUT", "/api/admin/plans/premium", { name: plan.name, description: plan.description, price_cents: plan.price_cents, features: plan.features, is_active: true, catalog_limit: null, limits: { ai_activities: 40, dictionary_lookups: 300, chat_messages: 201 } });
    expect(r.status).toBe(200);
    const { data: after } = await admin.from("usage_limits").select("daily_limit").eq("plan_id", "premium").eq("metric", "chat_messages").single();
    expect(after!.daily_limit).toBe(201);
    await admin.from("usage_limits").update({ daily_limit: before!.daily_limit }).eq("plan_id", "premium").eq("metric", "chat_messages");
    const bad = await call(boss, "PUT", "/api/admin/settings", { checkpoint_interval_seconds: 10, questions_min: 3, questions_max: 5, min_transcript_words: 12, level_change_min_answers: 30 });
    expect(bad.status).toBe(400);
  });

  it("páginas do painel abrem para o admin", async () => {
    for (const p of ["/admin", "/admin/videos", `/admin/videos/${videoId}`, "/admin/categorias", "/admin/usuarios", "/admin/planos"]) {
      const res = await fetch("http://127.0.0.1:3100" + p, { headers: { cookie: boss.cookie }, redirect: "manual" });
      expect(res.status, p).toBe(200);
    }
  });
});
