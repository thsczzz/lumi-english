"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api, ApiError } from "@/lib/api";
import type { Testimonial } from "@/lib/sales";

export function TestimonialsEditor({ initial }: { initial: Testimonial[] }) {
  const [items, setItems] = useState<Testimonial[]>(initial);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const set = (i: number, patch: Partial<Testimonial>) => setItems(items.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  async function save() {
    setBusy(true);
    try {
      await api("/api/admin/testimonials", { method: "PUT", json: items.filter((t) => t.name.trim() || t.text.trim()) });
      toast({ kind: "success", title: "Depoimentos salvos" });
      router.refresh();
    } catch (e) {
      const issue = ((e as ApiError).data?.issues as { message: string }[] | undefined)?.[0]?.message;
      toast({ kind: "error", title: issue ?? (e as Error).message });
    } finally { setBusy(false); }
  }

  return (
    <Card className="p-5">
      <CardHeader className="mb-4 p-0" title="Depoimentos na página inicial"
        subtitle="Só use depoimentos reais, com autorização de quem escreveu. Sem nenhum, a seção não aparece." />
      <div className="space-y-4">
        {items.map((t, i) => (
          <div key={i} className="grid gap-3 rounded-xl border border-line p-4 md:grid-cols-2">
            <Field label="Nome" htmlFor={`t-${i}-name`}><Input id={`t-${i}-name`} value={t.name} maxLength={60} placeholder="Ana, de Recife" onChange={(e) => set(i, { name: e.target.value })} /></Field>
            <Field label="Detalhe (opcional)" htmlFor={`t-${i}-detail`}><Input id={`t-${i}-detail`} value={t.detail} maxLength={80} placeholder="Assinante desde dezembro · nível B1" onChange={(e) => set(i, { detail: e.target.value })} /></Field>
            <div className="md:col-span-2"><Field label="Depoimento" htmlFor={`t-${i}-text`}>
              <Textarea id={`t-${i}-text`} rows={3} value={t.text} maxLength={400} onChange={(e) => set(i, { text: e.target.value })} />
            </Field></div>
            <div className="md:col-span-2"><Button variant="ghost" size="sm" onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /> Remover</Button></div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {items.length < 12 && <Button variant="secondary" onClick={() => setItems([...items, { name: "", detail: "", text: "" }])}><Plus className="h-4 w-4" /> Adicionar depoimento</Button>}
        <Button loading={busy} onClick={save}>Salvar depoimentos</Button>
      </div>
    </Card>
  );
}
