"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Trash2, Volume2, Repeat2, GraduationCap, Film } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { speak } from "@/components/player/glossary-panel";
import { api } from "@/lib/api";
import { relativeDays } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Word } from "./page";

export function WordList({ words }: { words: Word[] }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "due" | "learned">("all");
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const router = useRouter();
  const toast = useToast();
  const [now] = useState(() => Date.now());

  const list = useMemo(() => words.filter((w) => !removed.has(w.id)).filter((w) =>
    (!q || w.term.toLowerCase().includes(q.toLowerCase()) || w.translation.toLowerCase().includes(q.toLowerCase())) &&
    (filter === "all" || (filter === "due" ? new Date(w.due_at).getTime() <= now : w.learned))), [words, q, filter, removed, now]);

  if (!words.length) {
    return <EmptyState title="Nenhuma palavra salva ainda" description="Durante um vídeo, clique numa palavra sublinhada da legenda e toque em “Salvar em Minhas palavras”." mascot="music" action={<ButtonLink href="/catalogo">Escolher um vídeo</ButtonLink>} />;
  }
  const due = words.filter((w) => new Date(w.due_at).getTime() <= now).length;

  async function remove(w: Word) {
    if (!confirm(`Remover "${w.term}" das suas palavras?`)) return;
    setRemoved((s) => new Set(s).add(w.id));
    try {
      await api(`/api/vocabulary/${w.id}`, { method: "DELETE" });
      router.refresh();
    } catch (e) {
      setRemoved((s) => { const n = new Set(s); n.delete(w.id); return n; });
      toast({ kind: "error", title: (e as Error).message });
    }
  }

  const tab = (k: typeof filter, label: string) => (
    <button onClick={() => setFilter(k)} className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium", filter === k ? "bg-primary text-white" : "text-muted hover:bg-white/5")}>{label}</button>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-1 rounded-full border border-line bg-surface p-1">
          {tab("all", `Todas (${words.length})`)}{tab("due", `Para revisar (${due})`)}{tab("learned", "Aprendidas")}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 md:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar palavra" aria-label="Buscar palavra" className="h-10 w-full rounded-xl border border-line-strong bg-surface-2 pl-9 pr-3 text-sm outline-none focus:border-primary" />
          </div>
          <ButtonLink href="/revisao" size="sm" className="h-10"><Repeat2 className="h-4 w-4" /> Revisar</ButtonLink>
        </div>
      </div>
      {list.length === 0 ? (
        <p className="py-10 text-center text-muted">Nenhuma palavra neste filtro.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((w) => {
            const isDue = new Date(w.due_at).getTime() <= now;
            return (
              <li key={w.id} className="group rounded-2xl border border-line bg-surface p-4 transition hover:border-line-strong">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-semibold" lang="en">{w.term}</h3>
                      <button onClick={() => speak(w.term)} className="text-subtle hover:text-lilac" aria-label={`Ouvir ${w.term}`}><Volume2 className="h-4 w-4" /></button>
                      {w.learned ? <Badge tone="success"><GraduationCap className="h-3 w-3" /> Aprendida</Badge> : isDue ? <Badge tone="danger">Revisar hoje</Badge> : <Badge>Revisão {relativeDays(w.due_at)}</Badge>}
                    </div>
                    <p className="mt-0.5 text-lilac">{w.translation}</p>
                  </div>
                  <button onClick={() => remove(w)} className="rounded-lg p-1.5 text-subtle opacity-60 hover:bg-white/5 hover:text-ukred group-hover:opacity-100" aria-label={`Remover ${w.term}`}><Trash2 className="h-4 w-4" /></button>
                </div>
                {w.context_meaning && <p className="mt-2 text-sm text-muted">{w.context_meaning}</p>}
                {w.example_en && <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-sm"><span className="italic" lang="en">{w.example_en}</span>{w.example_pt && <span className="block text-muted">{w.example_pt}</span>}</p>}
                {w.videos && (
                  <Link href={`/catalogo/${w.videos.slug}`} className="mt-3 flex items-center gap-1.5 text-xs text-subtle hover:text-muted">
                    <Film className="h-3.5 w-3.5" /> {w.source_quote ? <span className="truncate italic">&ldquo;{w.source_quote}&rdquo;</span> : null} — {w.videos.title}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
