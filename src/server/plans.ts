import "server-only";
import { cache } from "react";
import { createAdminClient } from "./supabase/server";
import { HttpError } from "./http";
import { localDay } from "@/lib/gamification";

export type Metric = "activities";
export const METRICS: Metric[] = ["activities"];
export const METRIC_LABELS: Record<Metric, string> = {
  activities: "atividades com perguntas",
};

export type PlanInfo = {
  id: string;
  name: string;
  features: Record<string, boolean>;
  catalog_limit: number | null;
  limits: Partial<Record<Metric, number | null>>;
};

type PlanDef = Omit<PlanInfo, "limits"> & { limits: PlanInfo["limits"] };

// Planos e limites mudam raramente: ficam em memória por 30 s para não custar
// duas idas ao banco em cada página. O painel admin limpa o cache ao salvar.
const PLAN_TTL_MS = 30_000;
const planCache = new Map<string, { at: number; def: Promise<PlanDef> }>();

export function clearPlanCache() {
  planCache.clear();
}

function loadPlanDef(planId: string, fresh = false): Promise<PlanDef> {
  const hit = planCache.get(planId);
  if (!fresh && hit && Date.now() - hit.at < PLAN_TTL_MS) return hit.def;
  const db = createAdminClient();
  const def = Promise.all([
    db.from("plans").select("id,name,features,catalog_limit").eq("id", planId).single(),
    db.from("usage_limits").select("metric,daily_limit").eq("plan_id", planId),
  ]).then(([{ data: plan }, { data: limits }]) => ({
    id: plan?.id ?? "free",
    name: plan?.name ?? "Gratuito",
    features: (plan?.features as Record<string, boolean>) ?? {},
    catalog_limit: plan?.catalog_limit ?? null,
    limits: Object.fromEntries((limits ?? []).map((l) => [l.metric, l.daily_limit])),
  }));
  planCache.set(planId, { at: Date.now(), def });
  def.catch(() => planCache.delete(planId));
  return def;
}

/** Plano efetivo do usuário. As definições de plano vêm do cache; só a assinatura é lida a cada vez. */
export const getUserPlan = cache(async (userId: string, fresh = false): Promise<PlanInfo> => {
  const db = createAdminClient();
  // Busca a assinatura e, em paralelo, já aquece o plano gratuito (o caso mais comum).
  const freeDef = loadPlanDef("free", fresh);
  const { data: sub } = await db.from("subscriptions").select("plan_id,status,current_period_end").eq("user_id", userId).maybeSingle();
  const active = sub && ["active", "trialing"].includes(sub.status) && (!sub.current_period_end || new Date(sub.current_period_end) > new Date());
  return active ? loadPlanDef(sub!.plan_id, fresh) : freeDef;
});

/** Consome 1 unidade do limite diário. Lança 402 com mensagem clara quando acabar. */
export async function consumeUsage(userId: string, metric: Metric, timezone: string) {
  // Cobrança de limite sempre lê o plano direto do banco (sem cache).
  const plan = await getUserPlan(userId, true);
  const limit = plan.limits[metric] ?? null;
  const day = localDay(new Date(), timezone);
  const { data, error } = await createAdminClient().rpc("consume_usage", { p_user: userId, p_metric: metric, p_day: day, p_limit: limit });
  if (error) throw new HttpError(500, "Não foi possível verificar seu limite de uso.");
  if (data === -1) {
    throw new HttpError(402, `Você atingiu o limite diário de ${METRIC_LABELS[metric]} do plano ${plan.name}. O limite renova amanhã.`, "limit_reached", { metric, limit, plan: plan.id });
  }
  return { used: data as number, limit };
}

/** Devolve uma unidade (ex.: quando a atividade não pôde ser montada). */
export async function refundUsage(userId: string, metric: Metric, timezone: string) {
  const day = localDay(new Date(), timezone);
  const db = createAdminClient();
  const { data } = await db.from("usage_counters").select("count").eq("user_id", userId).eq("day", day).eq("metric", metric).maybeSingle();
  if (data && data.count > 0) await db.from("usage_counters").update({ count: data.count - 1 }).eq("user_id", userId).eq("day", day).eq("metric", metric);
}

export async function getUsageToday(userId: string, timezone: string) {
  const day = localDay(new Date(), timezone);
  const { data } = await createAdminClient().from("usage_counters").select("metric,count").eq("user_id", userId).eq("day", day);
  return Object.fromEntries((data ?? []).map((r) => [r.metric, r.count])) as Partial<Record<Metric, number>>;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const { data } = await createAdminClient().from("app_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? fallback;
}
