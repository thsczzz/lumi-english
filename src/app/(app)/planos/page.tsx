import { Check, X, Crown } from "lucide-react";
import { requirePageUser, requireUserId } from "@/server/auth";
import { createAdminClient } from "@/server/supabase/server";
import { getUserPlan, getUsageToday, METRIC_LABELS, type Metric } from "@/server/plans";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { UpgradeButton } from "./upgrade-button";
import { cn } from "@/lib/cn";

export const metadata = { title: "Planos" };

const FEATURE_LABELS: Record<string, string> = {
  premium_catalog: "Catálogo ampliado (títulos Premium)",
  glossary: "Glossário nas legendas e revisão espaçada",
  full_stats: "Estatísticas completas",
};

export default async function PlansPage() {
  const uid = await requireUserId();
  const profileP = requirePageUser().then((r) => r.profile);
  const db = createAdminClient();
  const [, { data: plans }, { data: limits }, current, usage] = await Promise.all([
    profileP,
    db.from("plans").select("*").eq("is_active", true).order("sort_order"),
    db.from("usage_limits").select("*"),
    getUserPlan(uid),
    profileP.then((p) => getUsageToday(uid, p.timezone)),
  ]);
  return (
    <div className="space-y-8 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Planos</h1>
        <p className="mt-1 text-muted">Você está no plano <b className="text-ink">{current.name}</b>.</p>
      </div>

      <Card className="p-5">
        <h2 className="font-display text-lg font-semibold">Seu uso hoje</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          {(Object.keys(METRIC_LABELS) as Metric[]).map((m) => {
            const lim = current.limits[m];
            const used = usage[m] ?? 0;
            return (
              <div key={m}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="first-letter:uppercase">{METRIC_LABELS[m]}</span><span className="text-muted">{used}{lim !== null && lim !== undefined ? ` / ${lim}` : " · ilimitado"}</span></div>
                <ProgressBar value={lim ? (used / lim) * 100 : 0} tone={lim && used >= lim ? "warning" : "primary"} />
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {(plans ?? []).map((p) => {
          const isCurrent = p.id === current.id;
          const pl = (limits ?? []).filter((l) => l.plan_id === p.id);
          const premium = p.id !== "free";
          return (
            <div key={p.id} className={cn("relative rounded-3xl border p-6", premium ? "border-2 border-ink bg-surface shadow-[6px_6px_0_var(--color-primary)]" : "border-line bg-surface")}>
              {premium && <Crown className="absolute right-6 top-6 h-6 w-6 text-warning" />}
              <h2 className="font-display text-2xl font-bold">{p.name}</h2>
              <p className="mt-1 text-sm text-muted">{p.description}</p>
              <p className="mt-5 font-display text-4xl font-bold">{p.price_cents ? `R$ ${(p.price_cents / 100).toFixed(2).replace(".", ",")}` : "Grátis"}<span className="text-base font-medium text-muted">{p.price_cents ? "/mês" : ""}</span></p>
              <ul className="mt-6 space-y-2.5 text-sm">
                {pl.map((l) => <li key={l.metric} className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {l.daily_limit === null ? `${METRIC_LABELS[l.metric as Metric]} ilimitadas`.replace(/^./, (c) => c.toUpperCase()) : `${l.daily_limit} ${METRIC_LABELS[l.metric as Metric]} por dia`}</li>)}
                {Object.entries(FEATURE_LABELS).map(([k, label]) => {
                  const on = k === "glossary" || Boolean((p.features as Record<string, boolean>)[k]);
                  return <li key={k} className={cn("flex items-center gap-2", !on && "text-subtle")}>{on ? <Check className="h-4 w-4 text-success" /> : <X className="h-4 w-4" />} {label}</li>;
                })}
                <li className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> Acompanhamento de progresso e gamificação</li>
              </ul>
              <div className="mt-6">
                {isCurrent ? <Badge tone="primary">Plano atual</Badge> : premium ? <UpgradeButton /> : null}
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-subtle">Os limites e preços são configuráveis pelo administrador. O pagamento online ainda não está ativo.</p>
    </div>
  );
}
