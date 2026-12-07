import "server-only";
import { createAdminClient } from "../supabase/server";
import { env } from "../env";
import { AIError, type AIFeature, type AIUsage } from "./types";

/** Preço por 1M de tokens (USD) — atualize conforme a tabela oficial da Anthropic. */
const PRICES: Record<string, { in: number; out: number; cacheRead: number }> = {
  "claude-opus-5-5": { in: 4, out: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { in: 2, out: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, cacheRead: 0.01 },
  "claude-fable-5-2": { in: 8, out: 40, cacheRead: 0.2 },
  mock: { in: 0, out: 0, cacheRead: 0 },
};

export function estimateCostUsd(u: Pick<AIUsage, "model" | "inputTokens" | "outputTokens" | "cacheReadTokens">) {
  const key = Object.keys(PRICES).find((k) => u.model.startsWith(k)) ?? "claude-opus-5-5";
  const p = PRICES[key];
  return (u.inputTokens * p.in + u.outputTokens * p.out + u.cacheReadTokens * p.cacheRead) / 1_000_000;
}

export async function logAIUsage(userId: string | null, feature: AIFeature, usage: AIUsage | null, error?: string, model?: string) {
  await createAdminClient().from("ai_usage_log").insert({
    user_id: userId,
    feature,
    provider: usage?.provider ?? "unknown",
    model: usage?.model ?? model ?? "unknown",
    input_tokens: usage?.inputTokens ?? 0,
    output_tokens: usage?.outputTokens ?? 0,
    cache_read_tokens: usage?.cacheReadTokens ?? 0,
    cost_usd: usage ? estimateCostUsd(usage) : 0,
    latency_ms: usage?.latencyMs ?? null,
    success: !error,
    error: error?.slice(0, 300) ?? null,
  });
}

/** Trava de segurança: interrompe chamadas se o gasto global do dia passar do orçamento. */
export async function assertBudget() {
  const budget = env.aiDailyBudgetUsd;
  if (!budget) return;
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const { data } = await createAdminClient().rpc("ai_cost_since", { p_since: since.toISOString() });
  const spent = Number(data ?? 0);
  if (spent >= budget) throw new AIError("O limite diário de uso de IA da plataforma foi atingido. Tente novamente amanhã.", "budget");
}
