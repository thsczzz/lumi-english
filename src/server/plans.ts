import "server-only";
import { createAdminClient } from "./supabase/server";
import { HttpError } from "./http";
import { localDay } from "@/lib/gamification";

export type Metric = "ai_activities" | "dictionary_lookups" | "chat_messages";
export const METRIC_LABELS: Record<Metric, string> = {
  ai_activities: "atividades com IA",
  dictionary_lookups: "consultas ao dicionário",
  chat_messages: "mensagens no assistente",
};

export type PlanInfo = {
  id: string;
  name: string;
  features: Record<string, boolean>;
  catalog_limit: number | null;
  limits: Partial<Record<Metric, number | null>>;
};

export async function getUserPlan(userId: string): Promise<PlanInfo> {
  const db = createAdminClient();
  const { data: sub } = await db.from("subscriptions").select("plan_id,status,current_period_end").eq("user_id", userId).maybeSingle();
  const active = sub && ["active", "trialing"].includes(sub.status) && (!sub.current_period_end || new Date(sub.current_period_end) > new Date());
  const planId = active ? sub!.plan_id : "free";
  const [{ data: plan }, { data: limits }] = await Promise.all([
    db.from("plans").select("id,name,features,catalog_limit").eq("id", planId).single(),
    db.from("usage_limits").select("metric,daily_limit").eq("plan_id", planId),
  ]);
  return {
    id: plan?.id ?? "free",
    name: plan?.name ?? "Gratuito",
    features: (plan?.features as Record<string, boolean>) ?? {},
    catalog_limit: plan?.catalog_limit ?? null,
    limits: Object.fromEntries((limits ?? []).map((l) => [l.metric, l.daily_limit])),
  };
}

/** Consome 1 unidade do limite diário. Lança 402 com mensagem clara quando acabar. */
export async function consumeUsage(userId: string, metric: Metric, timezone: string) {
  const plan = await getUserPlan(userId);
  const limit = plan.limits[metric] ?? null;
  const day = localDay(new Date(), timezone);
  const { data, error } = await createAdminClient().rpc("consume_usage", { p_user: userId, p_metric: metric, p_day: day, p_limit: limit });
  if (error) throw new HttpError(500, "Não foi possível verificar seu limite de uso.");
  if (data === -1) {
    throw new HttpError(402, `Você atingiu o limite diário de ${METRIC_LABELS[metric]} do plano ${plan.name}. O limite renova amanhã.`, "limit_reached", { metric, limit, plan: plan.id });
  }
  return { used: data as number, limit };
}

/** Devolve uma unidade (ex.: quando a IA falhou e o usuário não recebeu nada). */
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
