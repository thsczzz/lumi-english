import Link from "next/link";
import { Download } from "lucide-react";
import { createAdminClient } from "@/server/supabase/server";
import { getLaunchState } from "@/server/launch";
import { Card, CardHeader } from "@/components/ui/card";
import { LaunchOfferEditor } from "@/components/admin/launch-offer-editor";
import { computeFunnel, rate, PAID_EVENTS } from "@/lib/funnel";
import { STREAMING_SERVICES } from "@/lib/launch";
import { env } from "@/server/env";
import { cn } from "@/lib/cn";

export const metadata = { title: "Lançamento" };

const PERIODS = [
  { id: "7", label: "7 dias", days: 7 },
  { id: "30", label: "30 dias", days: 30 },
  { id: "tudo", label: "Desde o início", days: null },
] as const;

function sinceIso(days: number | null) {
  return days ? new Date(Date.now() - days * 86400_000).toISOString() : "1970-01-01T00:00:00Z";
}

const fmtDate = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const serviceLabel = (id: string) => STREAMING_SERVICES.find((s) => s.id === id)?.label ?? id;

export default async function AdminLaunch({ searchParams }: PageProps<"/admin/lancamento">) {
  const sp = await searchParams;
  const period = PERIODS.find((p) => p.id === sp.periodo) ?? PERIODS[1];
  const since = sinceIso(period.days);
  const db = createAdminClient();
  const [{ data: events }, { data: payments }, { data: waitlist, count: waitlistTotal }, { data: plans }, launch] = await Promise.all([
    db.from("funnel_events").select("event,visitor,ref,user_id").gte("created_at", since).limit(50000),
    db.from("billing_events").select("user_id,customer_email,plan_id,created_at").in("event", PAID_EVENTS).gte("created_at", since).order("created_at", { ascending: false }).limit(5000),
    db.from("waitlist").select("created_at,name,email,whatsapp,services,ref", { count: "exact" }).order("created_at", { ascending: false }).limit(50),
    db.from("plans").select("id,name,price_cents").eq("is_active", true).neq("id", "free").order("sort_order"),
    getLaunchState(),
  ]);
  const f = computeFunnel(events ?? [], payments ?? []);
  const steps = [
    { label: "Visitantes", value: f.visitors, sub: "pessoas que abriram a página inicial" },
    { label: "Lista da extensão", value: f.waitlist, sub: `${rate(f.waitlist, f.visitors)} dos visitantes` },
    { label: "Contas criadas", value: f.signups, sub: `${rate(f.signups, f.visitors)} dos visitantes` },
    { label: "Clicaram em assinar", value: f.checkout, sub: `${rate(f.checkout, f.signups)} das contas` },
    { label: "Pagaram", value: f.paid, sub: `${rate(f.paid, f.signups)} das contas` },
  ];
  const site = env.siteUrl.replace(/\/$/, "");
  const services = new Map<string, number>();
  for (const w of waitlist ?? []) for (const s of w.services ?? []) services.set(s, (services.get(s) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Validação do lançamento</h2>
          <p className="text-sm text-muted">Quem chega, quem se cadastra e quem paga. Meta: 20 a 30 pessoas testando.</p>
        </div>
        <nav className="flex gap-2" aria-label="Período">
          {PERIODS.map((p) => (
            <Link key={p.id} href={`/admin/lancamento?periodo=${p.id}`} className={cn("rounded-full border px-3 py-1.5 text-sm", p.id === period.id ? "border-primary/40 bg-primary-soft text-ink" : "border-line text-muted hover:text-ink")}>{p.label}</Link>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {steps.map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-xs text-muted">{s.label}</p>
            <p className="mt-1 font-display text-3xl font-bold">{s.value.toLocaleString("pt-BR")}</p>
            <p className="mt-1 text-xs text-subtle">{s.sub}</p>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <CardHeader className="mb-3 p-0" title="De onde vêm as pessoas" subtitle="Use links com ?ref= para saber qual canal funciona melhor." />
        <div className="mb-4 rounded-xl bg-surface-2 p-3 text-sm">
          <p className="font-medium">Links prontos para divulgar:</p>
          <ul className="mt-1 space-y-0.5 font-mono text-xs text-muted">
            {["instagram", "whatsapp", "tiktok", "amigos"].map((r) => <li key={r}>{site}/?ref={r}</li>)}
          </ul>
        </div>
        {f.byRef.length === 0 ? <p className="text-sm text-muted">Ainda sem visitas neste período.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted"><tr><th className="py-2 pr-4 font-medium">Origem</th><th className="py-2 pr-4 font-medium">Visitantes</th><th className="py-2 pr-4 font-medium">Lista</th><th className="py-2 pr-4 font-medium">Contas</th><th className="py-2 font-medium">Pagaram</th></tr></thead>
              <tbody className="divide-y divide-line">
                {f.byRef.map((r) => (
                  <tr key={r.ref}><td className="py-2 pr-4 font-medium">{r.ref}</td><td className="py-2 pr-4">{r.visitors}</td><td className="py-2 pr-4">{r.waitlist}</td><td className="py-2 pr-4">{r.signups}</td><td className="py-2 font-semibold">{r.paid}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <LaunchOfferEditor initial={launch.offer} plans={plans ?? []} spotsLeft={launch.spotsLeft} active={launch.active} />

      <Card className="p-5">
        <CardHeader className="mb-3 p-0" title={`Lista de espera da extensão (${waitlistTotal ?? 0})`}
          subtitle={services.size ? `Onde assistem: ${[...services.entries()].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${serviceLabel(s)} ${n}`).join(" · ")}` : "Ninguém ainda. Divulgue a página inicial."}
          action={<a href="/api/admin/waitlist" className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong px-3 py-1.5 text-sm font-medium hover:bg-surface-2"><Download className="h-4 w-4" /> Baixar planilha</a>} />
        {(waitlist ?? []).length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted"><tr><th className="py-2 pr-4 font-medium">Quando</th><th className="py-2 pr-4 font-medium">Nome</th><th className="py-2 pr-4 font-medium">E-mail</th><th className="py-2 pr-4 font-medium">WhatsApp</th><th className="py-2 pr-4 font-medium">Streamings</th><th className="py-2 font-medium">Origem</th></tr></thead>
              <tbody className="divide-y divide-line">
                {(waitlist ?? []).map((w) => (
                  <tr key={w.email}>
                    <td className="whitespace-nowrap py-2 pr-4 text-muted">{fmtDate(w.created_at)}</td>
                    <td className="py-2 pr-4">{w.name ?? "—"}</td>
                    <td className="py-2 pr-4">{w.email}</td>
                    <td className="whitespace-nowrap py-2 pr-4">{w.whatsapp ? <a className="text-primary hover:underline" href={`https://wa.me/${w.whatsapp.replace(/\D/g, "").replace(/^(?!55)/, "55")}`} target="_blank" rel="noreferrer">{w.whatsapp}</a> : "—"}</td>
                    <td className="py-2 pr-4">{(w.services ?? []).map(serviceLabel).join(", ") || "—"}</td>
                    <td className="py-2">{w.ref ?? "direto"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <CardHeader className="mb-3 p-0" title="Pagamentos no período" />
        {(payments ?? []).length === 0 ? <p className="text-sm text-muted">Nenhum pagamento ainda.</p> : (
          <ul className="divide-y divide-line text-sm">
            {(payments ?? []).slice(0, 30).map((p, i) => (
              <li key={i} className="flex justify-between py-2"><span>{p.customer_email ?? "—"}</span><span className="text-muted">{p.plan_id ?? "?"} · {fmtDate(p.created_at)}</span></li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
