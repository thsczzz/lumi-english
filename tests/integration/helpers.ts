import { readFileSync, existsSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}

export const BASE = process.env.TEST_BASE_URL ?? "http://127.0.0.1:3100";
export const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
export const admin: SupabaseClient = createClient(SUPA_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

export type TestUser = { id: string; email: string; password: string; cookie: string; db: SupabaseClient };

/** Cria um usuário confirmado, faz login e devolve o cookie de sessão que o app espera. */
export async function createUser(name: string): Promise<TestUser> {
  const email = `t-${name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.test`;
  const password = "Senha-de-teste-123";
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  const jar = new Map<string, string>();
  const ssr = createServerClient(SUPA_URL, ANON, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cs) => cs.forEach((c) => (c.value ? jar.set(c.name, c.value) : jar.delete(c.name))),
    },
  });
  const { error: e2 } = await ssr.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  const db = createClient(SUPA_URL, ANON, { auth: { persistSession: false } });
  await db.auth.signInWithPassword({ email, password });
  const cookie = [...jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ");
  return { id: data.user.id, email, password, cookie, db };
}

export async function call<T = Record<string, unknown>>(u: TestUser | null, method: string, path: string, body?: unknown) {
  const res = await fetch(BASE + path, {
    method,
    redirect: "manual",
    headers: { ...(u ? { cookie: u.cookie } : {}), ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, body: json };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
