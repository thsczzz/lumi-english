import "server-only";
import { createAdminClient } from "../supabase/server";

/** Rate limit de janela fixa guardado no Postgres (funciona com várias instâncias serverless). */
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("rate_limit_hit", { p_key: key, p_window_seconds: windowSeconds, p_max: max });
  if (error) return true; // falha aberta para não derrubar o app; o erro aparece nos logs do banco
  return Boolean(data);
}
