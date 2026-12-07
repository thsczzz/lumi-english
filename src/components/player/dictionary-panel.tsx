"use client";
import { useEffect, useState } from "react";
import { BookmarkPlus, BookmarkCheck, Volume2, X, AlertTriangle } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import Link from "next/link";

type Entry = {
  term: string; lemma: string; part_of_speech: string; translation: string; context_meaning: string;
  pronunciation_ipa: string; pronunciation_tip_pt: string; example_en: string; example_pt: string; usage_note: string | null;
};

export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = 0.9;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("en-US")) ?? window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("en"));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
  return true;
}

export function DictionaryPanel({ term, line, videoId, onClose }: { term: string; line: string; videoId: string; onClose: () => void }) {
  const [entry, setEntry] = useState<Entry | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let alive = true;
    api<Entry>("/api/dictionary", { json: { term, line } })
      .then((e) => alive && setEntry(e))
      .catch((e: ApiError) => alive && setError(e));
    return () => { alive = false; };
  }, [term, line]);

  async function save() {
    if (!entry) return;
    setSaving(true);
    try {
      const r = await api<{ alreadySaved: boolean; achievements: { title: string }[] }>("/api/vocabulary", {
        json: {
          term: entry.term, translation: entry.translation, context_meaning: entry.context_meaning,
          pronunciation: entry.pronunciation_ipa, example_en: entry.example_en, example_pt: entry.example_pt,
          source_video_id: videoId, source_quote: line,
        },
      });
      setSaved(true);
      toast({ kind: "success", title: r.alreadySaved ? "Essa palavra já estava salva" : `"${entry.term}" salva em Minhas palavras` });
      r.achievements.forEach((a) => toast({ kind: "achievement", title: "Conquista desbloqueada!", description: a.title }));
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div role="dialog" aria-label={`Dicionário: ${term}`} className="w-full max-w-md animate-pop rounded-2xl border border-line-strong bg-surface/97 p-5 text-left shadow-2xl backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-lilac">Word</p>
          <h3 className="font-display text-2xl font-bold">{entry?.term ?? term}</h3>
          {entry && <p className="text-sm text-muted">{entry.part_of_speech}{entry.pronunciation_ipa && <span className="ml-2 font-mono text-xs text-subtle">/{entry.pronunciation_ipa.replace(/^\/|\/$/g, "")}/</span>}</p>}
        </div>
        <div className="flex gap-1">
          <button onClick={() => speak(entry?.term ?? term)} className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-ink" aria-label="Ouvir pronúncia"><Volume2 className="h-5 w-5" /></button>
          <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-ink" aria-label="Fechar"><X className="h-5 w-5" /></button>
        </div>
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
          <p className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> {error.message}</p>
          {error.code === "limit_reached" && <Link href="/planos" className="mt-2 inline-block font-semibold underline">Ver planos</Link>}
        </div>
      ) : !entry ? (
        <div className="mt-4 space-y-2" aria-busy="true" aria-label="Carregando significado">
          <div className="skeleton h-5 w-1/2 rounded" /><div className="skeleton h-4 w-full rounded" /><div className="skeleton h-4 w-4/5 rounded" />
        </div>
      ) : (
        <div className="mt-4 space-y-3 text-sm">
          <div><p className="text-xs text-subtle">Tradução</p><p className="text-lg font-semibold">{entry.translation}</p></div>
          <div><p className="text-xs text-subtle">Neste contexto</p><p className="text-ink/90">{entry.context_meaning}</p></div>
          {entry.pronunciation_tip_pt && <div><p className="text-xs text-subtle">Pronúncia</p><p className="text-ink/90">{entry.pronunciation_tip_pt}</p></div>}
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="italic">&ldquo;{entry.example_en}&rdquo;</p>
            <p className="mt-1 text-muted">&ldquo;{entry.example_pt}&rdquo;</p>
          </div>
          {entry.usage_note && <p className="text-xs text-muted">💡 {entry.usage_note}</p>}
          <Button onClick={save} loading={saving} disabled={saved} variant={saved ? "secondary" : "primary"} className="w-full">
            {saved ? <><BookmarkCheck className="h-4 w-4" /> Salva</> : <><BookmarkPlus className="h-4 w-4" /> Salvar nos favoritos</>}
          </Button>
        </div>
      )}
    </div>
  );
}
