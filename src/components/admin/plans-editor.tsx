"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";

const METRICS = { activities: "Atividades (pausas com perguntas) por dia" } as const;
const FEATURES: Record<string, string> = { full_stats: "Estatísticas completas", premium_catalog: "Catálogo Premium" };

type Plan = { id: string; name: string; description: string; price_cents: number; features: Record<string, boolean>; is_active: boolean; catalog_limit: number | null; checkout_url?: string | null; limits: Record<string, number | null> };

function PlanCard({ plan }: { plan: Plan }) {
  const [p, setP] = useState(plan);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const nullableNum = (v: string) => (v === "" ? null : Math.max(0, Math.floor(Number(v))));
  async function save() {
    setBusy(true);
    try {
      await api(`/api/admin/plans/${p.id}`, { method: "PUT", json: { name: p.name, description: p.description, price_cents: p.price_cents, features: p.features, is_active: p.is_active, catalog_limit: p.catalog_limit, checkout_url: p.checkout_url?.trim() || null, limits: Object.fromEntries(Object.keys(METRICS).map((m) => [m, p.limits[m] ?? null])) } });
      toast({ kind: "success", title: `Plano ${p.name} salvo` });
      router.refresh();
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
    } finally { setBusy(false); }
  }
  return (
    <Card className="p-5">
      <CardHeader className="mb-4 p-0" title={`Plano ${p.name}`} subtitle={`ID: ${p.id}`} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome" htmlFor={`${p.id}-name`}><Input id={`${p.id}-name`} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
        <Field label="Preço mensal (R$)" htmlFor={`${p.id}-price`} hint="Exibido na página de planos. O valor cobrado é o da oferta na Cakto: mude nos dois lugares."><Input id={`${p.id}-price`} type="number" step="0.01" min={0} value={(p.price_cents / 100).toFixed(2)} onChange={(e) => setP({ ...p, price_cents: Math.round(Number(e.target.value) * 100) })} /></Field>
        <div className="md:col-span-2"><Field label="Descrição" htmlFor={`${p.id}-desc`}><Input id={`${p.id}-desc`} value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} /></Field></div>
        {Object.entries(METRICS).map(([m, label]) => (
          <Field key={m} label={label} htmlFor={`${p.id}-${m}`} hint="Vazio = ilimitado">
            <Input id={`${p.id}-${m}`} type="number" min={0} value={p.limits[m] ?? ""} onChange={(e) => setP({ ...p, limits: { ...p.limits, [m]: nullableNum(e.target.value) } })} />
          </Field>
        ))}
        {p.id !== "free" && (
          <div className="md:col-span-2"><Field label="Link do checkout (Cakto)" htmlFor={`${p.id}-checkout`} hint="Cakto > Produtos > APP ENG > Ofertas: copie o link da oferta deste plano.">
            <Input id={`${p.id}-checkout`} type="url" placeholder="https://pay.cakto.com.br/..." value={p.checkout_url ?? ""} onChange={(e) => setP({ ...p, checkout_url: e.target.value })} />
          </Field></div>
        )}
        <Field label="Limite de títulos no catálogo" htmlFor={`${p.id}-cat`} hint="Vazio = catálogo inteiro">
          <Input id={`${p.id}-cat`} type="number" min={0} value={p.catalog_limit ?? ""} onChange={(e) => setP({ ...p, catalog_limit: nullableNum(e.target.value) })} />
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {Object.entries(FEATURES).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm">
            <input type="checkbox" className="size-4 accent-[#3a5bdc]" checked={Boolean(p.features[k])} onChange={(e) => setP({ ...p, features: { ...p.features, [k]: e.target.checked } })} />{label}
          </label>
        ))}
        <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm">
          <input type="checkbox" className="size-4 accent-[#3a5bdc]" checked={p.is_active} onChange={(e) => setP({ ...p, is_active: e.target.checked })} />Plano ativo
        </label>
      </div>
      <div className="mt-4 flex justify-end"><Button onClick={save} loading={busy}>Salvar plano</Button></div>
    </Card>
  );
}

export function PlansEditor({ plans }: { plans: Plan[] }) {
  return <div className="grid gap-6 xl:grid-cols-2">{plans.map((p) => <PlanCard key={p.id} plan={p} />)}</div>;
}

type Settings = { checkpoint_interval_seconds: number; questions_min: number; questions_max: number; level_change_min_answers: number };

export function SettingsEditor({ initial }: { initial: Settings }) {
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const field = (k: keyof Settings, label: string, hint: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <Field label={label} htmlFor={k} hint={hint}><Input id={k} type="number" value={s[k]} onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })} {...props} /></Field>
  );
  async function save() {
    setBusy(true);
    try { await api("/api/admin/settings", { method: "PUT", json: s }); toast({ kind: "success", title: "Configurações salvas" }); }
    catch (e) { toast({ kind: "error", title: (e as Error).message }); }
    finally { setBusy(false); }
  }
  return (
    <Card className="p-5">
      <CardHeader className="mb-4 p-0" title="Configurações de aprendizado" subtitle="Valem para novas sessões. Pausas já atingidas não são recalculadas." />
      <div className="grid gap-4 md:grid-cols-3">
        {field("checkpoint_interval_seconds", "Intervalo entre pausas (segundos)", `Atual: ${Math.round(s.checkpoint_interval_seconds / 60 * 10) / 10} min de reprodução efetiva`, { min: 60, max: 3600 })}
        {field("questions_max", "Máximo de perguntas por pausa", "Se o trecho tiver mais perguntas cadastradas, as que sobrarem vão para a próxima pausa.", { min: 1, max: 10 })}
        {field("level_change_min_answers", "Respostas para sugerir mudança de nível", "Evita mudar o nível por uma única atividade.", { min: 10, max: 500 })}
      </div>
      <div className="mt-4 flex justify-end"><Button onClick={save} loading={busy}>Salvar configurações</Button></div>
    </Card>
  );
}
