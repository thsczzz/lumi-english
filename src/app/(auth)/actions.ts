"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/server/supabase/server";
import { env } from "@/server/env";
import { rateLimit } from "@/server/security/rate-limit";
import { track } from "@/server/launch";

export type AuthState = { error?: string; fieldErrors?: Record<string, string>; success?: string } | undefined;

const email = z.email("Informe um e-mail válido.").max(254);
const password = z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").max(72, "Senha muito longa.")
  .regex(/[A-Za-z]/, "Use pelo menos uma letra.").regex(/\d/, "Use pelo menos um número.");

async function ipKey(prefix: string) {
  const h = await headers();
  return `${prefix}:${h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`;
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.";
  if (m.includes("already registered") || m.includes("already been registered")) return "Este e-mail já tem conta. Tente entrar ou recuperar a senha.";
  if (m.includes("rate limit") || m.includes("too many")) return "Muitas tentativas. Aguarde alguns minutos.";
  if (m.includes("weak") || m.includes("pwned")) return "Senha fraca ou vazada. Escolha outra senha.";
  if (m.includes("same password") || m.includes("should be different")) return "A nova senha deve ser diferente da anterior.";
  return "Não foi possível concluir. Tente novamente.";
}

function safeNext(next: unknown) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ name: z.string().trim().min(2, "Informe seu nome.").max(80), email, password }).safeParse({
    name: form.get("name"), email: form.get("email"), password: form.get("password"),
  });
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  if (!(await rateLimit(await ipKey("signup"), 8, 3600))) return { error: "Muitas tentativas de cadastro. Tente mais tarde." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.name }, emailRedirectTo: `${env.siteUrl}/auth/callback?next=/onboarding` },
  });
  if (error) return { error: translateAuthError(error.message) };
  if (data.user) await track("signup", { userId: data.user.id });
  if (!data.session) return { success: "Conta criada! Enviamos um link de confirmação para o seu e-mail." };
  redirect("/onboarding");
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ email, password: z.string().min(1, "Informe sua senha.") }).safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  if (!(await rateLimit(await ipKey("signin"), 20, 600))) return { error: "Muitas tentativas. Aguarde alguns minutos." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: translateAuthError(error.message) };
  redirect(safeNext(form.get("next")));
}

export async function requestPasswordReset(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { fieldErrors: { email: "Informe um e-mail válido." } };
  if (!(await rateLimit(await ipKey("reset"), 5, 3600))) return { error: "Muitas solicitações. Tente mais tarde." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${env.siteUrl}/auth/callback?next=/redefinir-senha` });
  // Mesma resposta sempre, para não revelar quais e-mails têm conta.
  return { success: "Se houver uma conta com este e-mail, você receberá um link para criar uma nova senha." };
}

export async function updatePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ password, confirm: z.string() }).refine((d) => d.password === d.confirm, { message: "As senhas não conferem.", path: ["confirm"] })
    .safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "O link expirou. Solicite a recuperação de senha novamente." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: translateAuthError(error.message) };
  return { success: "Senha atualizada! Você já pode continuar." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/entrar");
}
