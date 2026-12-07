"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Save, Plus } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";

type Cat = { id: string; name: string; slug: string; sort_order: number; count: number };

export function CategoryManager({ categories }: { categories: Cat[] }) {
  const [rows, setRows] = useState(categories);
  const [nw, setNw] = useState({ name: "", slug: "" });
  const toast = useToast();
  const router = useRouter();
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try { await fn(); toast({ kind: "success", title: msg }); router.refresh(); }
    catch (e) { toast({ kind: "error", title: (e as Error).message }); }
  };
  const upd = (id: string, k: keyof Cat, v: string) => setRows((r) => r.map((c) => (c.id === id ? { ...c, [k]: k === "sort_order" ? Number(v) : v } : c)));

  return (
    <Card className="p-5">
      <CardHeader className="mb-4 p-0" title="Categorias" subtitle="Usadas como filtros no catálogo." />
      <div className="space-y-2">
        {rows.map((c) => (
          <div key={c.id} className="grid grid-cols-[1fr_1fr_80px_auto] items-center gap-2">
            <Input aria-label="Nome" value={c.name} onChange={(e) => upd(c.id, "name", e.target.value)} />
            <Input aria-label="Slug" value={c.slug} onChange={(e) => upd(c.id, "slug", e.target.value)} />
            <Input aria-label="Ordem" type="number" value={c.sort_order} onChange={(e) => upd(c.id, "sort_order", e.target.value)} />
            <div className="flex items-center gap-1">
              <span className="w-16 text-xs text-muted">{c.count} vídeo(s)</span>
              <Button size="sm" variant="ghost" aria-label="Salvar" onClick={() => run(() => api(`/api/admin/categories/${c.id}`, { method: "PUT", json: { name: c.name, slug: c.slug, sort_order: c.sort_order } }), "Categoria salva")}><Save className="size-4" /></Button>
              <Button size="sm" variant="ghost" aria-label="Excluir" onClick={() => window.confirm(`Excluir "${c.name}"? Os vídeos ficam sem categoria.`) && run(async () => { await api(`/api/admin/categories/${c.id}`, { method: "DELETE" }); setRows((r) => r.filter((x) => x.id !== c.id)); }, "Categoria excluída")}><Trash2 className="size-4" /></Button>
            </div>
          </div>
        ))}
      </div>
      <form className="mt-5 grid grid-cols-[1fr_1fr_auto] gap-2 border-t border-line pt-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/admin/categories", { json: { ...nw, sort_order: rows.length + 1 } }); setNw({ name: "", slug: "" }); }, "Categoria criada"); }}>
        <Input placeholder="Nova categoria" value={nw.name} required onChange={(e) => setNw({ name: e.target.value, slug: e.target.value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") })} />
        <Input placeholder="slug" value={nw.slug} required pattern="[a-z0-9-]+" onChange={(e) => setNw({ ...nw, slug: e.target.value })} />
        <Button type="submit"><Plus className="size-4" /> Adicionar</Button>
      </form>
    </Card>
  );
}
