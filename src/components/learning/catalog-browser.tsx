"use client";
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { VideoCard, VideoRow } from "./video-card";
import { EmptyState } from "@/components/ui/empty-state";
import { CEFR_LEVELS, type Cefr } from "@/lib/cefr";
import { KIND_LABELS } from "@/lib/format";
import type { CatalogVideo } from "@/server/data/catalog";
import { cn } from "@/lib/cn";

type Category = { id: string; slug: string; name: string };

export function CatalogBrowser({ videos, categories, recommended, level }: { videos: CatalogVideo[]; categories: Category[]; recommended: CatalogVideo[]; level: Cefr }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [lvl, setLvl] = useState<Cefr | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const filtering = Boolean(q || cat || lvl || kind);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return videos.filter((v) =>
      (!term || v.title.toLowerCase().includes(term) || v.description.toLowerCase().includes(term)) &&
      (!cat || v.category?.id === cat) && (!lvl || v.cefr_level === lvl) && (!kind || v.kind === kind));
  }, [videos, q, cat, lvl, kind]);

  const usedCats = categories.filter((c) => videos.some((v) => v.category?.id === c.id));
  const kinds = [...new Set(videos.map((v) => v.kind))];
  const chip = (active: boolean) => cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition", active ? "border-primary bg-primary text-white" : "border-line-strong text-muted hover:text-ink hover:bg-white/5");

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar filmes, séries e vídeos" aria-label="Buscar no catálogo"
            className="h-12 w-full rounded-2xl border border-line-strong bg-surface-2 pl-10 pr-10 text-ink outline-none placeholder:text-subtle focus:border-primary focus:ring-2 focus:ring-primary/30" />
          {q && <button onClick={() => setQ("")} aria-label="Limpar busca" className="absolute right-3 top-1/2 -translate-y-1/2 text-subtle hover:text-ink"><X className="h-4 w-4" /></button>}
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrar por nível">
          <button className={chip(!lvl)} onClick={() => setLvl(null)}>Todos os níveis</button>
          {CEFR_LEVELS.map((l) => <button key={l} className={chip(lvl === l)} onClick={() => setLvl(lvl === l ? null : l)}>{l}</button>)}
          <span className="mx-1 w-px shrink-0 bg-line-strong" />
          {kinds.map((k) => <button key={k} className={chip(kind === k)} onClick={() => setKind(kind === k ? null : k)}>{KIND_LABELS[k] ?? k}</button>)}
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrar por categoria">
          <button className={chip(!cat)} onClick={() => setCat(null)}>Todas as categorias</button>
          {usedCats.map((c) => <button key={c.id} className={chip(cat === c.id)} onClick={() => setCat(cat === c.id ? null : c.id)}>{c.name}</button>)}
        </div>
      </div>

      {filtering ? (
        filtered.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
            {filtered.map((v) => <div key={v.id} className="[&>a]:w-full"><VideoCard video={v} /></div>)}
          </div>
        ) : (
          <EmptyState title="Nada encontrado" description="Tente outro filtro ou termo de busca." mascot="sleep" />
        )
      ) : (
        <>
          <VideoRow title="Recomendado para você" subtitle={`Com base no seu nível (${level}) e no que você já assistiu`} videos={recommended} size="lg" />
          {videos.some((v) => v.progress && !v.progress.completed && v.progress.pct > 0) && (
            <VideoRow title="Continuar assistindo" videos={videos.filter((v) => v.progress && !v.progress.completed && v.progress.pct > 0)} />
          )}
          {CEFR_LEVELS.map((l) => {
            const list = videos.filter((v) => v.cefr_level === l);
            return list.length ? <VideoRow key={l} title={`Nível ${l}`} videos={list} /> : null;
          })}
          {usedCats.map((c) => <VideoRow key={c.id} title={c.name} videos={videos.filter((v) => v.category?.id === c.id)} />)}
        </>
      )}
    </div>
  );
}
