"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api, ApiError } from "@/lib/api";
import type { LaunchOffer } from "@/lib/launch";

type Plan = { id: string; name: string; price_cents: number };

export function LaunchOfferEditor({ initial, plans, spotsLeft, active }: { initial: LaunchOffer; plans: Plan[]; spotsLeft: number | null; active: boolean }) {
  const [o, setO] = useState(initial);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const setPlan = (id: string, patch: Partial<{ price_cents: number; checkout_url: string }>) => {
    const cur = o.plans[id] ?? { price_cents: 0, checkout_url: "" };
    setO({ ...o, plans: { ...o.plans, [id]: { ...cur, ...patch } } });
  };

  async function save() {
    setBusy(true);
    try {
      // Plano sem link fica fora da oferta (continua com o preço normal).
      const plansOut = Object.fromEntries(Object.entries(o.plans).filter(([, v]) => v.checkout_url.trim() && v.price_cents > 0).map(([k, v]) => [k, { ...v, checkout_url: v.checkout_url.trim() }]));
      await api("/api/admin/launch", { method: "PUT", json: { ...o, plans: plansOut, ends_at: o.ends_at || null } });
      toast({ kind: "success", title: "Oferta salva" });
      router.refresh();
    } catch (e) {
      const issue = ((e as ApiError).data?.issues as { message: string }[] | undefined)?.[0]?.message;
      toast({ kind: "error", title: issue ?? (e as Error).message });
    } finally { setBusy(false); }
  }

  return (
    <Card className="p-5">
      <CardHeader className="mb-4 p-0" title="Oferta de lançamento"
        subtitle={active ? `No ar agora${spotsLeft != null ? ` · restam ${spotsLeft} vagas` : ""}` : "Desligada: o site mostra os preços normais."} />
      <label className="mb-4 flex w-fit items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-medium">
        <input type="checkbox" className="size-4 accent-[#3a5bdc]" checked={o.enabled} onChange={(e) => setO({ ...o, enabled: e.target.checked })} /> Oferta ligada
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Título" htmlFor="lo-title"><Input id="lo-title" value={o.title} maxLength={80} onChange={(e) => setO({ ...o, title: e.target.value })} /></Field>
        <Field label="Vagas" htmlFor="lo-spots" hint="Conta quem já assinou pela Cakto. Vazio = sem limite.">
          <Input id="lo-spots" type="number" min={0} value={o.spots_total ?? ""} onChange={(e) => setO({ ...o, spots_total: e.target.value === "" ? null : Math.max(0, Math.floor(Number(e.target.value))) })} />
        </Field>
        <div className="md:col-span-2"><Field label="Texto" htmlFor="lo-text" hint="Aparece na página inicial e em Planos.">
          <Input id="lo-text" value={o.text} maxLength={240} placeholder="Os 30 primeiros assinantes pagam o preço de lançamento para sempre." onChange={(e) => setO({ ...o, text: e.target.value })} />
        </Field></div>
        <Field label="Termina em" htmlFor="lo-end" hint="Vazio = até acabarem as vagas.">
          <Input id="lo-end" type="date" value={o.ends_at ?? ""} onChange={(e) => setO({ ...o, ends_at: e.target.value || null })} />
        </Field>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {plans.map((p) => (
          <div key={p.id} className="space-y-3 rounded-xl border border-line p-4">
            <p className="font-semibold">{p.name} <span className="text-sm font-normal text-muted">(normal R$ {(p.price_cents / 100).toFixed(2).replace(".", ",")})</span></p>
            <Field label="Preço de fundador (R$)" htmlFor={`lo-${p.id}-price`}>
              <Input id={`lo-${p.id}-price`} type="number" step="0.01" min={0} value={o.plans[p.id] ? (o.plans[p.id].price_cents / 100).toFixed(2) : ""} onChange={(e) => setPlan(p.id, { price_cents: Math.round(Number(e.target.value) * 100) })} />
            </Field>
            <Field label="Link da oferta na Cakto" htmlFor={`lo-${p.id}-url`} hint="Oferta com o preço de fundador. Sem link, este plano fica no preço normal.">
              <Input id={`lo-${p.id}-url`} type="url" placeholder="https://pay.cakto.com.br/..." value={o.plans[p.id]?.checkout_url ?? ""} onChange={(e) => setPlan(p.id, { checkout_url: e.target.value })} />
            </Field>
          </div>
        ))}
      </div>
      <Button className="mt-5" loading={busy} onClick={save}>Salvar oferta</Button>
    </Card>
  );
}
