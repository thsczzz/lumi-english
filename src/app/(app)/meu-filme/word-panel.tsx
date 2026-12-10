"use client";
import { useState } from "react";
import { BookmarkCheck, BookmarkPlus, ExternalLink, Volume2, X } from "lucide-react";
import { api } from "@/lib/api";
import { speak } from "@/components/player/glossary-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

/**
 * Painel de palavra para legendas do próprio aluno.
 * Sem IA e sem dicionário pago: o aluno ouve a pronúncia, consulta um dicionário
 * externo se quiser, escreve a tradução com as próprias palavras e salva.
 */
export function WordPanel({ word, line, linePt, onClose }: { word: string; line: string; linePt: string | null; onClose: () => void }) {
  const toast = useToast();
  const [term, setTerm] = useState(word);
  const [translation, setTranslation] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const q = encodeURIComponent(term.trim() || word);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!term.trim() || !translation.trim()) return;
    setSaving(true);
    try {
      const r = await api<{ alreadySaved: boolean; achievements: { title: string }[] }>("/api/vocabulary", {
        json: {
          term: term.trim().slice(0, 80),
          translation: translation.trim().slice(0, 200),
          example_en: line.slice(0, 300) || undefined,
          example_pt: linePt?.slice(0, 300) || undefined,
          source_video_id: null,
          source_quote: line.slice(0, 400) || null,
        },
      });
      setSaved(true);
      toast({ kind: "success", title: r.alreadySaved ? "Essa palavra já estava salva" : `"${term.trim()}" salva em Minhas palavras` });
      r.achievements.forEach((a) => toast({ kind: "achievement", title: "Conquista desbloqueada!", description: a.title }));
    } catch (err) {
      toast({ kind: "error", title: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div role="dialog" aria-label={`Palavra: ${word}`} className="w-full max-w-md animate-pop rounded-2xl border border-line-strong bg-surface p-5 text-left text-ink shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-lilac">Palavra da legenda</p>
          <h3 className="truncate font-display text-2xl font-bold">{word}</h3>
        </div>
        <div className="flex gap-1">
          <button type="button" onClick={() => speak(term || word)} className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-ink" aria-label="Ouvir pronúncia"><Volume2 className="h-5 w-5" /></button>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-ink" aria-label="Fechar"><X className="h-5 w-5" /></button>
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-surface-2 p-3 text-sm">
        <p className="italic" lang="en">&ldquo;{line}&rdquo;</p>
        {linePt && <p className="mt-1 text-muted" lang="pt-BR">&ldquo;{linePt}&rdquo;</p>}
        <button type="button" onClick={() => speak(line)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"><Volume2 className="h-3.5 w-3.5" /> Ouvir a fala devagar</button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <a className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-muted hover:text-ink" target="_blank" rel="noreferrer" href={`https://dictionary.cambridge.org/pt/dicionario/ingles-portugues/${q}`}>Dicionário Cambridge <ExternalLink className="h-3 w-3" /></a>
        <a className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-muted hover:text-ink" target="_blank" rel="noreferrer" href={`https://translate.google.com/?sl=en&tl=pt&op=translate&text=${q}`}>Google Tradutor <ExternalLink className="h-3 w-3" /></a>
      </div>

      <form onSubmit={save} className="mt-4 space-y-3 text-sm">
        <label className="block">
          <span className="text-xs text-subtle">Palavra ou expressão (pode completar, ex.: &ldquo;give up&rdquo;)</span>
          <Input value={term} onChange={(e) => setTerm(e.target.value)} maxLength={80} lang="en" disabled={saved} />
        </label>
        <label className="block">
          <span className="text-xs text-subtle">O que significa nesta cena? (com suas palavras)</span>
          <Input value={translation} onChange={(e) => setTranslation(e.target.value)} maxLength={200} placeholder="ex.: desistir" autoFocus disabled={saved} />
        </label>
        <Button type="submit" loading={saving} disabled={saved || !term.trim() || !translation.trim()} variant={saved ? "secondary" : "primary"} className="w-full">
          {saved ? <><BookmarkCheck className="h-4 w-4" /> Salva</> : <><BookmarkPlus className="h-4 w-4" /> Salvar em Minhas palavras</>}
        </Button>
      </form>
    </div>
  );
}
