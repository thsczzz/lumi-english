"use client";
import { useState } from "react";
import { BookmarkPlus, BookmarkCheck, Volume2, X } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export type GlossaryEntry = {
  id: string; term: string; translation: string; context_meaning: string; part_of_speech: string;
  pronunciation: string; example_en: string; example_pt: string;
  /** Se for um falso amigo: a palavra em português que engana. */
  false_friend?: string;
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

export function GlossaryPanel({ entry, line, videoId, onClose }: { entry: GlossaryEntry; line: string; videoId: string; onClose: () => void }) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const toast = useToast();

  async function save() {
    setSaving(true);
    try {
      const r = await api<{ alreadySaved: boolean; achievements: { title: string }[] }>("/api/vocabulary", {
        json: {
          term: entry.term, translation: entry.translation, context_meaning: entry.context_meaning || undefined,
          pronunciation: entry.pronunciation || undefined, example_en: entry.example_en || undefined, example_pt: entry.example_pt || undefined,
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
    <div role="dialog" aria-label={`Glossário: ${entry.term}`} className="w-full max-w-md animate-pop rounded-2xl border border-line-strong bg-surface/97 p-5 text-left shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={entry.false_friend ? "text-xs font-semibold uppercase tracking-wider text-ukred" : "text-xs font-semibold uppercase tracking-wider text-lilac"}>{entry.false_friend ? "Falso amigo" : "Glossário"}</p>
          <h3 className="font-display text-2xl font-bold">{entry.term}</h3>
          {(entry.part_of_speech || entry.pronunciation) && (
            <p className="text-sm text-muted">{entry.part_of_speech}{entry.pronunciation && <span className="ml-2 font-mono text-xs text-subtle">{entry.pronunciation}</span>}</p>
          )}
        </div>
        <div className="flex gap-1">
          <button onClick={() => speak(entry.term)} className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-ink" aria-label="Ouvir pronúncia"><Volume2 className="h-5 w-5" /></button>
          <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-ink" aria-label="Fechar"><X className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="mt-4 space-y-3 text-sm">
        <div><p className="text-xs text-subtle">Tradução</p><p className="text-lg font-semibold">{entry.translation}</p></div>
        {entry.false_friend && (
          <p className="rounded-xl border border-ukred/30 bg-ukred/10 p-3 text-ink">
            <b>Não</b> significa &ldquo;{entry.false_friend}&rdquo;. Esse é um erro muito comum de quem fala português.
          </p>
        )}
        {entry.context_meaning && <div><p className="text-xs text-subtle">{entry.false_friend ? "Como não errar" : "Nesta cena"}</p><p className="text-ink/90">{entry.context_meaning}</p></div>}
        {entry.example_en && (
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="italic">&ldquo;{entry.example_en}&rdquo;</p>
            {entry.example_pt && <p className="mt-1 text-muted">&ldquo;{entry.example_pt}&rdquo;</p>}
          </div>
        )}
        <Button onClick={save} loading={saving} disabled={saved} variant={saved ? "secondary" : "primary"} className="w-full">
          {saved ? <><BookmarkCheck className="h-4 w-4" /> Salva</> : <><BookmarkPlus className="h-4 w-4" /> Salvar em Minhas palavras</>}
        </Button>
      </div>
    </div>
  );
}
