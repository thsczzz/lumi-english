import "server-only";
import { redirect } from "next/navigation";
import { getProfile } from "./auth";
import { getUserPlan } from "./plans";
import { HttpError } from "./http";
import { requireApiProfile } from "./profile";

/**
 * O app não tem mais plano gratuito: só usa quem tem assinatura ativa
 * (Premium pago pela Cakto ou concedido pelo admin). Administradores sempre entram.
 * "free" continua existindo no banco só como o estado "sem assinatura".
 */
export async function hasPaidAccess(userId: string): Promise<boolean> {
  const [plan, profile] = await Promise.all([getUserPlan(userId), getProfile()]);
  return Boolean(profile?.is_admin) || plan.id !== "free";
}

/** Para páginas de estudo: manda para /planos quem ainda não assinou. */
export async function requirePaidPage(userId: string) {
  if (!(await hasPaidAccess(userId))) redirect("/planos?assinar=1");
}

/** Para rotas de API de estudo. */
export async function requirePaidApiProfile() {
  const profile = await requireApiProfile();
  if (!profile.is_admin && (await getUserPlan(profile.id)).id === "free") {
    throw new HttpError(402, "Assine o Premium para continuar estudando.", "subscription_required");
  }
  return profile;
}
