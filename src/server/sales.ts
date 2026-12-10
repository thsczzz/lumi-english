import "server-only";
import { createAdminClient } from "./supabase/server";
import { parseTestimonials, type SalePlan, type Testimonial } from "@/lib/sales";
import type { Cefr } from "@/lib/cefr";

/** Planos à venda (sem o estado interno "free"), com o limite diário de atividades. */
export async function getPlansForSale(): Promise<SalePlan[]> {
  const db = createAdminClient();
  const [{ data: plans }, { data: limits }] = await Promise.all([
    db.from("plans").select("id,name,description,price_cents,features,sort_order").eq("is_active", true).neq("id", "free").order("sort_order"),
    db.from("usage_limits").select("plan_id,metric,daily_limit").eq("metric", "activities"),
  ]);
  return (plans ?? []).map((p) => ({
    ...p,
    features: (p.features as Record<string, boolean>) ?? {},
    activities: (limits ?? []).find((l) => l.plan_id === p.id)?.daily_limit ?? null,
  }));
}

export async function getTestimonials(): Promise<Testimonial[]> {
  const { data } = await createAdminClient().from("app_settings").select("value").eq("key", "testimonials").maybeSingle();
  return parseTestimonials(data?.value);
}

export type ShowcaseItem = { id: string; slug: string; title: string; kind: string; cefr_level: Cefr; cover_url: string; is_premium: boolean };

/**
 * Títulos publicados com capa, para mostrar o que tem no catálogo (página inicial e Planos).
 * Episódios ficam de fora: aparece a série. Se `level` vier, os do nível da pessoa vêm primeiro.
 */
export async function getShowcase(limit = 8, level?: Cefr | null): Promise<{ items: ShowcaseItem[]; total: number }> {
  const db = createAdminClient();
  const [{ data: videos }, { data: eps }] = await Promise.all([
    db.from("videos").select("id,slug,title,kind,cefr_level,cover_url,is_premium").eq("is_published", true).order("created_at", { ascending: false }),
    db.from("video_episodes").select("episode_id"),
  ]);
  const episode = new Set((eps ?? []).map((e) => e.episode_id));
  const all = ((videos ?? []) as (Omit<ShowcaseItem, "cover_url"> & { cover_url: string | null })[]).filter((v) => !episode.has(v.id));
  const withCover = all.filter((v): v is ShowcaseItem => Boolean(v.cover_url));
  if (level) withCover.sort((a, b) => Number(b.cefr_level === level) - Number(a.cefr_level === level));
  return { items: withCover.slice(0, limit), total: all.length };
}

/** Nome do plano que libera os títulos exclusivos (hoje, o Max). */
export async function getExclusivePlanName(): Promise<string> {
  const plans = await getPlansForSale();
  return [...plans].reverse().find((p) => p.features.premium_catalog)?.name ?? plans[plans.length - 1]?.name ?? "Max";
}
