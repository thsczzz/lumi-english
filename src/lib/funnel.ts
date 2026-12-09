/** Contas do funil de lançamento (puro, para testar sem banco). */

export type FunnelRow = { event: string; visitor: string | null; ref: string | null; user_id: string | null };
export type PaymentRow = { user_id: string | null; customer_email: string | null };

export type Funnel = {
  visitors: number;
  waitlist: number;
  signups: number;
  checkout: number;
  paid: number;
  byRef: { ref: string; visitors: number; waitlist: number; signups: number; paid: number }[];
};

export const PAID_EVENTS = ["purchase_approved", "subscription_created"];

export function computeFunnel(events: FunnelRow[], payments: PaymentRow[]): Funnel {
  const sets = { visitors: new Set<string>(), waitlist: new Set<string>(), signups: new Set<string>(), checkout: new Set<string>() };
  const refOfUser = new Map<string, string>();
  const per = new Map<string, { visitors: Set<string>; waitlist: number; signups: number; paid: Set<string> }>();
  const bucket = (ref: string | null) => {
    const k = ref || "direto";
    if (!per.has(k)) per.set(k, { visitors: new Set(), waitlist: 0, signups: 0, paid: new Set() });
    return per.get(k)!;
  };
  events.forEach((e, i) => {
    const who = e.visitor ?? e.user_id ?? `anon-${i}`;
    if (e.event === "landing_view") { sets.visitors.add(who); bucket(e.ref).visitors.add(who); }
    else if (e.event === "waitlist_join") { sets.waitlist.add(`${who}-${i}`); bucket(e.ref).waitlist++; }
    else if (e.event === "signup") {
      const id = e.user_id ?? who;
      if (!sets.signups.has(id)) { sets.signups.add(id); bucket(e.ref).signups++; }
      if (e.user_id) refOfUser.set(e.user_id, e.ref || "direto");
    } else if (e.event === "checkout_click") sets.checkout.add(e.user_id ?? who);
  });
  const paid = new Set<string>();
  for (const p of payments) {
    const id = p.user_id ?? (p.customer_email ? `email:${p.customer_email}` : null);
    if (!id || paid.has(id)) continue;
    paid.add(id);
    bucket(p.user_id ? refOfUser.get(p.user_id) ?? null : null).paid.add(id);
  }
  return {
    visitors: sets.visitors.size,
    waitlist: sets.waitlist.size,
    signups: sets.signups.size,
    checkout: sets.checkout.size,
    paid: paid.size,
    byRef: [...per.entries()]
      .map(([ref, v]) => ({ ref, visitors: v.visitors.size, waitlist: v.waitlist, signups: v.signups, paid: v.paid.size }))
      .sort((a, b) => b.paid - a.paid || b.signups - a.signups || b.visitors - a.visitors),
  };
}

/** "12%" de b sobre a; "—" sem base. */
export function rate(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—";
}
