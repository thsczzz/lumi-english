"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export type BatchVideo = { id: string; title: string };

/** Gera perguntas com IA, um vídeo por vez, para todos os vídeos com legenda em inglês e sem perguntas. */
export function BatchAiQuestions({ videos, aiEnabled }: { videos: BatchVideo[]; aiEnabled: boolean }) {
  const [running, setRunning] = useState(false);
  const [glossary, setGlossary] = useState(true);
  const [log, setLog] = useState<{ title: string; text: string; ok: boolean }[]>([]);
  const router = useRouter();

  if (!videos.length && !log.length) return null;

  async function run() {
    if (!window.confirm(`Gerar perguntas com IA para ${videos.length} vídeo(s)? Elas entram como rascunho para você revisar.`)) return;
    setRunning(true);
    setLog([]);
    for (const v of videos) {
      setLog((l) => [...l, { title: v.title, text: "gerando…", ok: true }]);
      let entry: { title: string; text: string; ok: boolean };
      try {
        const r = await api<{ created: number; glossaryCreated: number }>(`/api/admin/videos/${v.id}/generate-questions`, { json: { glossary } });
        entry = { title: v.title, text: `${r.created} pergunta(s)${r.glossaryCreated ? `, ${r.glossaryCreated} termo(s)` : ""}`, ok: true };
      } catch (e) {
        entry = { title: v.title, text: (e as Error).message, ok: false };
      }
      setLog((l) => [...l.slice(0, -1), entry]);
    }
    setRunning(false);
    router.refresh();
  }

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">Perguntas com IA em lote</p>
          <p className="text-sm text-muted">
            {aiEnabled
              ? `${videos.length} vídeo(s) têm legenda em inglês e ainda não têm perguntas. A IA cria rascunhos; você revisa e publica em cada vídeo.`
              : "Para usar, coloque a chave ANTHROPIC_API_KEY na Vercel (veja o README, seção “Perguntas com IA”)."}
          </p>
        </div>
        {aiEnabled && videos.length > 0 && (
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[#3a5bdc]" checked={glossary} onChange={(e) => setGlossary(e.target.checked)} disabled={running} /> com glossário</label>
            <Button size="sm" onClick={run} loading={running}><Sparkles className="size-4" /> Gerar para todos</Button>
          </div>
        )}
      </div>
      {log.length > 0 && (
        <ul className="space-y-1 text-sm">
          {log.map((l, i) => <li key={i}><span className="font-medium">{l.title}:</span> <span className={l.ok ? "text-muted" : "text-ukred"}>{l.text}</span></li>)}
        </ul>
      )}
      {running && <p className="text-xs text-subtle">Não feche esta página até terminar. Cada vídeo leva de alguns segundos a poucos minutos.</p>}
    </Card>
  );
}
