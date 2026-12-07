import "server-only";

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variável de ambiente ausente: ${name}. Veja .env.example e o README.`);
  return v;
}

export const env = {
  get supabaseUrl() { return req("NEXT_PUBLIC_SUPABASE_URL"); },
  get supabaseAnonKey() { return req("NEXT_PUBLIC_SUPABASE_ANON_KEY"); },
  get supabaseServiceKey() { return req("SUPABASE_SERVICE_ROLE_KEY"); },
  get siteUrl() { return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"; },
  get aiProvider() { return (process.env.AI_PROVIDER ?? "anthropic").toLowerCase(); },
  get anthropicKey() { return process.env.ANTHROPIC_API_KEY; },
  model(feature: "questions" | "dictionary" | "chat") {
    const map = { questions: "AI_MODEL_QUESTIONS", dictionary: "AI_MODEL_DICTIONARY", chat: "AI_MODEL_CHAT" } as const;
    return process.env[map[feature]] || "claude-opus-5-5";
  },
  get aiDailyBudgetUsd() {
    const v = Number(process.env.AI_DAILY_BUDGET_USD);
    return Number.isFinite(v) && v > 0 ? v : null;
  },
  get isProd() { return process.env.NODE_ENV === "production"; },
};
