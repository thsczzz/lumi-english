import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { IDENTITY_HEADER, readIdentity, verifyAccessToken } from "@/lib/auth-token";
import { env } from "./env";
import { createClient, createAdminClient } from "./supabase/server";
import type { Cefr } from "@/lib/cefr";

export type Profile = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  cefr_level: Cefr | null;
  onboarding_completed: boolean;
  is_admin: boolean;
  daily_goal_minutes: number;
  preferences: { subtitles?: "en" | "pt" | "off"; autoPause?: boolean; explanations?: "pt" | "en"; focusSkills?: string[] };
  timezone: string;
  xp: number;
  current_streak: number;
  longest_streak: number;
  last_study_date: string | null;
  /** Protetores de sequência (0 a 2). Antes da migração de hábito, pode vir ausente. */
  streak_freezes?: number;
  level_suggestion: Cefr | null;
  created_at: string;
};

export type AuthUser = { id: string; email: string | null };

/**
 * Usuário autenticado ou null.
 * 1. Normalmente o proxy já verificou o login nesta requisição e mandou a
 *    identidade num cabeçalho assinado: custo zero.
 * 2. Sem o cabeçalho, verifica aqui (localmente quando possível, senão no
 *    servidor de autenticação do Supabase).
 */
export const getUser = cache(async (): Promise<AuthUser | null> => {
  const h = await headers();
  const fromProxy = await readIdentity(h.get(IDENTITY_HEADER), env.supabaseServiceKey);
  if (fromProxy) return { id: fromProxy.sub, email: fromProxy.email };

  const supabase = await createClient();
  const { data: s } = await supabase.auth.getSession();
  const token = s.session?.access_token;
  if (!token) return null;
  const local = await verifyAccessToken(token, process.env.SUPABASE_JWT_SECRET);
  if (local !== undefined) return local ? { id: local.sub, email: local.email } : null;
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || !sub) return null;
  return { id: sub, email: typeof data.claims.email === "string" ? data.claims.email : null };
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUser();
  if (!user) return null;
  const { data } = await createAdminClient().from("users_profiles").select("*").eq("id", user.id).single();
  return (data as Profile) ?? null;
});

/** Para páginas: redireciona ao login / onboarding quando necessário. */
export async function requirePageUser(opts: { allowOnboarding?: boolean } = {}) {
  const user = await getUser();
  if (!user) redirect("/entrar");
  const profile = await getProfile();
  if (!profile) redirect("/entrar");
  if (!opts.allowOnboarding && !profile.onboarding_completed) redirect("/onboarding");
  return { user, profile };
}

export async function requirePageAdmin() {
  const { user, profile } = await requirePageUser({ allowOnboarding: true });
  if (!profile.is_admin) redirect("/dashboard");
  return { user, profile };
}

/** Só o id do usuário logado (custo zero quando o proxy já verificou). Para começar consultas sem esperar o perfil. */
export async function requireUserId(): Promise<string> {
  const user = await getUser();
  if (!user) redirect("/entrar");
  return user.id;
}
