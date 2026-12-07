import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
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
  level_suggestion: Cefr | null;
  created_at: string;
};

export type AuthUser = { id: string; email: string | null };

/**
 * Usuário autenticado ou null. Usa getClaims(): com as chaves de assinatura
 * assimétricas do Supabase (padrão em projetos novos) o token é verificado
 * aqui mesmo, sem ida ao servidor de autenticação. Em projetos com a chave
 * antiga (HS256) a biblioteca consulta o servidor, como antes.
 */
export const getUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await createClient();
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
