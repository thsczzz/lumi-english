import "server-only";
import { cookies } from "next/headers";
import { createAdminClient } from "./supabase/server";
import { log } from "./log";
import { cleanRef, offerActive, parseOffer, spotsLeft, REF_COOKIE, VISITOR_COOKIE, type LaunchOffer } from "@/lib/launch";

export type FunnelEvent = "landing_view" | "signup" | "checkout_click" | "waitlist_join";

/** Assinantes pagos pela Cakto (contam como vagas da oferta usadas). */
async function spotsTaken(): Promise<number> {
  const { count } = await createAdminClient().from("subscriptions").select("user_id", { count: "exact", head: true }).eq("provider", "cakto");
  return count ?? 0;
}

export type LaunchState = { offer: LaunchOffer; active: boolean; spotsLeft: number | null };

export async function getLaunchState(): Promise<LaunchState> {
  const [{ data }, taken] = await Promise.all([
    createAdminClient().from("app_settings").select("value").eq("key", "launch_offer").maybeSingle(),
    spotsTaken(),
  ]);
  const offer = parseOffer(data?.value);
  return { offer, active: offerActive(offer, taken), spotsLeft: spotsLeft(offer, taken) };
}

/** Lê a origem e o id anônimo do visitante gravados pelo navegador. */
export async function visitorContext() {
  const c = await cookies();
  const vid = c.get(VISITOR_COOKIE)?.value;
  return { ref: cleanRef(c.get(REF_COOKIE)?.value), visitor: vid && /^[a-z0-9-]{8,64}$/i.test(vid) ? vid : null };
}

/** Grava um passo do funil. Nunca derruba a requisição se falhar. */
export async function track(event: FunnelEvent, extra: { userId?: string | null; planId?: string | null; ref?: string | null; visitor?: string | null } = {}) {
  try {
    const ctx = await visitorContext();
    const { error } = await createAdminClient().from("funnel_events").insert({
      event,
      ref: extra.ref ?? ctx.ref,
      visitor: extra.visitor ?? ctx.visitor,
      user_id: extra.userId ?? null,
      plan_id: extra.planId ?? null,
    });
    if (error) log.error("funnel.track", { event, message: error.message });
  } catch (e) {
    log.error("funnel.track", { event, error: e instanceof Error ? e.message : String(e) });
  }
}
