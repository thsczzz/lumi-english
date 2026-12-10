import { Check, Crown, Sparkles, X } from "lucide-react";
import { requirePageUser, requireUserId } from "@/server/auth";
import { createAdminClient } from "@/server/supabase/server";
import { getUserPlan, getUsageToday, METRIC_LABELS, type Metric } from "@/server/plans";
import { hasPaidAccess } from "@/server/access";
import { Card } from "@/components/ui/card";
import { Badge, LevelBadge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { ButtonLink } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { cn } from "@/lib/cn";
import { UpgradeButton } from "./upgrade-button";
import { AwaitPayment } from "./await-payment";
import { getLaunchState } from "@/server/launch";
import { getShowcase } from "@/server/sales";
import { planRows, perDayCents } from "@/lib/sales";
import { CEFR_INFO } from "@/lib/cefr";
import { Showcase } from "@/components/marketing/showcase";
import { TrustRow } from "@/components/marketing/guarantee";
import { Faq } from "@/components/marketing/faq";

export const metadata = { title: "Planos" };

type PlanRow = { id: string; name: string; description: string; price_cents: number; features: Record<string, boolean>; sort_order: number };
const brl = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

export default async function PlansPage({ searchParams }: PageProps<"/planos">) {
  const uid = await requireUserId();
  const sp = await searchParams;
  const profileP = requirePageUser().then((r) => r.profile);
  const db = createAdminClient();
  const [profile, { data: plansRaw }, { data: limits }, current, paid, { data: sub }, launch, { count: startedCheckout }] = await Promise.all([
    profileP,
    // "free" é só o estado "sem assinatura": não aparece à venda.
    db.from("plans").select("id,name,description,price_cents,features,sort_order").eq("is_active", true).neq("id", "free").order("sort_order"),
    db.from("usage_limits").select("plan_id,metric,daily_limit"),
    getUserPlan(uid),
    hasPaidAccess(uid),
    db.from("subscriptions").select("current_period_end").eq("user_id", uid).maybeSingle(),
    getLaunchState(),
    // Já clicou em assinar antes e não concluiu? (Pix expirado, cartão recusado...)
    db.from("funnel_events").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("event", "checkout_click"),
  ]);
  const founder = launch.active ? launch.offer : null;
  const founderPrice = (planId: string) => founder?.plans[planId]?.price_cents;
  const usage = paid ? await getUsageToday(uid, profile.timezone) : {};
  const plans = (plansRaw ?? []) as PlanRow[];
  const subscribed = current.id !== "free";
  const currentRank = plans.find((p) => p.id === current.id)?.sort_order ?? -1;
  const limitOf = (planId: string) => (limits ?? []).find((l) => l.plan_id === planId && l.metric === "activities")?.daily_limit;
  const top = plans[plans.length - 1];
  const base = plans.length > 1 ? plans[0] : null;
  const level = profile.cefr_level;
  const showcase = !paid ? await getShowcase(4, level) : null;
  const baseRows = base ? planRows({ features: base.features, activities: limitOf(base.id) ?? null }) : [];

  return (
    <div className="space-y-8 animate-fade-up">
      {!paid ? (
        <Card className="p-6">
          <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
            <Mascot variant="wave" size={110} />
            <div>
              {level ? (
                <>
                  <p className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted sm:justify-start">Resultado do seu teste: <LevelBadge level={level} withName /></p>
                  <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Seu plano para evoluir a partir do {level}</h1>
                  <p className="mt-2 text-muted">
                    {CEFR_INFO[level].description} Escolha um plano e comece hoje com vídeos no seu nível: o Lumi explica as palavras difíceis em português e faz perguntas sobre cada cena.
                  </p>
                </>
              ) : (
                <>
                  <h1 className="font-display text-3xl font-bold tracking-tight">Escolha seu plano</h1>
                  <p className="mt-2 text-muted">Para assistir, responder às perguntas e salvar palavras, escolha um plano.</p>
                </>
              )}
              <p className="mt-2 text-sm text-subtle">Pagamento na página segura da Cakto (Pix ou cartão). O acesso libera sozinho logo depois.</p>
            </div>
          </div>
          {showcase && showcase.items.length > 0 && (
            <div className="mt-6 border-t border-line pt-5">
              <p className="mb-3 text-sm font-semibold">{level ? "Para começar no seu nível" : "Um pouco do catálogo"}</p>
              <Showcase items={showcase.items} premiumLabel={top?.name} />
            </div>
          )}
        </Card>
      ) : (
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Planos</h1>
          <p className="mt-1 text-muted">
            {subscribed
              ? <>Você está no plano <b className="text-ink">{current.name}</b>{sub?.current_period_end ? <>, com acesso garantido até <b className="text-ink">{formatDate(sub.current_period_end)}</b></> : null}.</>
              : <>Conta de administrador: acesso completo.</>}
          </p>
        </div>
      )}

      {sp.pago === "1" && !subscribed && <AwaitPayment />}

      {sp.pago !== "1" && !paid && (startedCheckout ?? 0) > 0 && (
        <p className="rounded-2xl border border-line bg-surface p-4 text-sm">
          <b>Faltou pouco!</b> Você começou a assinar e não terminou. Se o Pix expirou ou o cartão foi recusado, é só clicar no plano de novo para gerar um pagamento novo.
        </p>
      )}

      {founder && !subscribed && (
        <div className="rounded-2xl border-2 border-ink bg-marker px-5 py-4 text-night shadow-[4px_4px_0_var(--color-stamp)]">
          <p className="font-display text-xl">{founder.title}</p>
          <p className="mt-1 text-sm">
            {founder.text || "Assine agora e pague o preço de lançamento enquanto continuar assinante."}
            {launch.spotsLeft != null && <> Restam <b>{launch.spotsLeft} vagas</b>.</>}
          </p>
        </div>
      )}

      {paid && (
        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold">Seu uso hoje</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-3">
            {(Object.keys(METRIC_LABELS) as Metric[]).map((m) => {
              const lim = current.limits[m];
              const used = usage[m] ?? 0;
              return (
                <div key={m}>
                  <div className="mb-1.5 flex justify-between text-sm"><span className="first-letter:uppercase">{METRIC_LABELS[m]}</span><span className="text-muted">{used}{lim !== null && lim !== undefined ? ` / ${lim}` : " · sem limite"}</span></div>
                  <ProgressBar value={lim ? (used / lim) * 100 : 0} tone={lim && used >= lim ? "warning" : "primary"} />
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="mx-auto grid max-w-4xl items-center gap-6 pt-4 md:grid-cols-2">
        {plans.map((p) => {
          const isTop = p.id === top?.id && plans.length > 1;
          const isCurrent = p.id === current.id;
          const rows = planRows({ features: p.features, activities: limitOf(p.id) ?? null });
          const upgrade = subscribed && p.sort_order > currentRank;
          const cta = isCurrent ? null : upgrade ? `Fazer upgrade para o ${p.name}` : `Assinar ${p.name}`;

          if (!isTop) {
            return (
              <div key={p.id} className="rounded-3xl border border-line-strong bg-surface p-6 md:p-7">
                <h2 className="font-display text-2xl font-bold">{p.name}</h2>
                <p className="mt-1 text-sm text-muted">{p.description}</p>
                <p className="mt-5 font-display text-4xl font-bold">
                  {founderPrice(p.id) ? <><span className="mr-2 text-xl text-subtle line-through">{brl(p.price_cents)}</span>{brl(founderPrice(p.id)!)}</> : brl(p.price_cents)}
                  <span className="text-base font-medium text-muted">/mês</span>
                </p>
                {founderPrice(p.id) && <p className="mt-1 text-sm font-semibold text-primary">{founder!.title}, para sempre</p>}
                <p className="mt-1 text-sm text-muted">Cerca de {brl(perDayCents(founderPrice(p.id) ?? p.price_cents))} por dia</p>
                <ul className="mt-6 space-y-2.5 text-sm">
                  {rows.map((r) => (
                    <li key={r.key} className={cn("flex items-start gap-2", !r.on && "text-subtle line-through decoration-line-strong")}>
                      {r.on ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : <X className="mt-0.5 h-4 w-4 shrink-0" />} {r.label}
                    </li>
                  ))}
                </ul>
                <div className="mt-7">
                  {isCurrent ? <Badge tone="primary">Plano atual</Badge> : <UpgradeButton plan={p.id} label={cta!} className={buttonSecondary} />}
                </div>
              </div>
            );
          }

          const topPrice = founderPrice(p.id) ?? p.price_cents;
          const diff = base ? topPrice - (founderPrice(base.id) ?? base.price_cents) : 0;
          return (
            <div key={p.id} className="relative rounded-3xl border-2 border-ink bg-night p-6 text-white shadow-[8px_8px_0_var(--color-marker)] order-first mt-4 md:order-none md:-my-4 md:mt-0 md:p-8">
              <span className="absolute -top-4 left-6 rotate-[-2deg] rounded-md border-2 border-ink bg-marker px-3 py-1 text-xs font-bold uppercase tracking-wider text-ink shadow-[2px_2px_0_var(--color-ink)]">
                Mais completo
              </span>
              <Mascot variant="laugh" size={92} className="absolute -right-3 -top-12 hidden rotate-6 sm:block" />
              <div className="flex items-center gap-2">
                <Crown className="h-6 w-6 text-marker" />
                <h2 className="font-display text-3xl font-bold">{p.name}</h2>
              </div>
              <p className="mt-1 text-sm text-white/70">{p.description}</p>
              <p className="mt-5 font-display text-5xl font-bold">
                {topPrice !== p.price_cents && <span className="mr-2 text-2xl text-white/50 line-through">{brl(p.price_cents)}</span>}
                {brl(topPrice)}<span className="text-base font-medium text-white/60">/mês</span>
              </p>
              {topPrice !== p.price_cents && <p className="mt-1 text-sm font-semibold text-marker">{founder!.title}, para sempre</p>}
              <p className="mt-2 text-sm text-white/70">
                Cerca de {brl(perDayCents(topPrice))} por dia
                {diff > 0 && <> · só <b className="bg-marker px-1 text-ink">{brl(diff)} a mais</b> que o {base!.name}</>}
              </p>
              {base && <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-white/50">Tudo do {base.name}, e mais:</p>}
              <ul className={cn("space-y-2.5 text-[0.95rem]", base ? "mt-3" : "mt-6")}>
                {rows.map((r) => {
                  const extra = base && r.on && baseRows.find((b) => b.key === r.key)?.label !== r.label;
                  return (
                    <li key={r.key} className={cn("flex items-start gap-2", extra ? "font-semibold" : "text-white/80")}>
                      {extra ? <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-marker" /> : <Check className="mt-0.5 h-4 w-4 shrink-0 text-marker/80" />}
                      <span className={cn(extra && "underline decoration-marker decoration-2 underline-offset-4")}>{r.label}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-8">
                {isCurrent
                  ? <span className="inline-flex rounded-full bg-marker px-3 py-1 text-xs font-bold text-ink">Seu plano atual</span>
                  : <UpgradeButton plan={p.id} label={cta!} className="h-13 bg-marker text-base text-ink shadow-[0_3px_0_#b39200] hover:bg-[#ffd633] active:shadow-[0_1px_0_#b39200]" />}
              </div>
              {upgrade && <p className="mt-3 text-xs text-white/60">Depois de assinar o {p.name}, cancele o plano anterior pelo e-mail da Cakto para não pagar os dois.</p>}
            </div>
          );
        })}
      </div>

      {paid && subscribed && <div className="flex justify-center"><ButtonLink href="/dashboard" variant="secondary">Continuar estudando</ButtonLink></div>}

      {!subscribed && <TrustRow className="mx-auto max-w-3xl" />}

      {!paid && (
        <section className="mx-auto max-w-3xl">
          <h2 className="mb-4 font-display text-2xl font-bold">Dúvidas antes de assinar</h2>
          <Faq />
        </section>
      )}

      <p className="text-center text-xs text-subtle">
        Assinatura mensal pela Cakto, renovada automaticamente. Cancele quando quiser pelo e-mail de compra que a Cakto envia.
      </p>
    </div>
  );
}

const buttonSecondary = "border border-line-strong bg-surface text-ink shadow-[0_2px_0_var(--color-line-strong)] hover:bg-surface-2";
