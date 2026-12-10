"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { readVideoDuration, uploadMedia } from "./media-upload";

export type SeriesDefaults = {
  id: string; slug: string; cefr_level: string; difficulty: number; category_id: string | null;
  audio_language: string; cover_url: string | null; is_premium: boolean;
};

type Row = { name: string; status: "fila" | "enviando" | "ok" | "erro"; progress: number; message?: string };

/** "Episódio 3 - O Retorno.mp4" -> "Episódio 3 - O Retorno"; "S01E03" vira temporada/episódio. */
export function episodeFromFilename(name: string) {
  const base = name.replace(/\.[^.]+$/, "").replace(/[._]+/g, " ").replace(/\s+/g, " ").trim();
  const m = base.match(/s(\d{1,2})\s*e(\d{1,3})/i) ?? base.match(/(\d{1,2})x(\d{1,3})/i);
  return { title: base, season: m ? Number(m[1]) : null, episode: m ? Number(m[2]) : null };
}

/** Envia vários arquivos de uma vez e cria um episódio para cada um, na ordem do nome do arquivo. */
export function BulkEpisodes({ series, nextSeason, nextEpisode }: { series: SeriesDefaults; nextSeason: number; nextEpisode: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function run(files: File[]) {
    files.sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
    setRows(files.map((f) => ({ name: f.name, status: "fila", progress: 0 })));
    setBusy(true);
    const update = (i: number, r: Partial<Row>) => setRows((all) => all.map((x, j) => (j === i ? { ...x, ...r } : x)));
    let season = nextSeason;
    let episode = nextEpisode;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const info = episodeFromFilename(file.name);
      const s = info.season ?? season;
      const e = info.episode ?? episode;
      update(i, { status: "enviando" });
      try {
        const [url, duration] = await Promise.all([uploadMedia(file, "video", (p) => update(i, { progress: p })), readVideoDuration(file)]);
        await api("/api/admin/videos", { json: {
          slug: `${series.slug}-t${s}e${e}`.slice(0, 80), title: info.title, description: "", kind: "episode",
          category_id: series.category_id, cefr_level: series.cefr_level, difficulty: series.difficulty,
          duration_seconds: duration ?? 0, audio_language: series.audio_language, cover_url: series.cover_url,
          video_url: url, is_premium: series.is_premium, is_published: true,
          series_id: series.id, season: s, episode_number: e,
        } });
        update(i, { status: "ok", progress: 1, message: `T${s}:E${e}` });
      } catch (err) {
        update(i, { status: "erro", message: (err as Error).message });
      }
      season = s;
      episode = e + 1;
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-line-strong p-4">
      <input ref={input} type="file" accept="video/*,.mkv" multiple className="hidden"
        onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) void run(fs); }} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => input.current?.click()}>
          <UploadCloud className="size-4" /> Enviar vários episódios
        </Button>
        <p className="text-xs text-muted">Escolha vários arquivos de uma vez. Cada um vira um episódio, na ordem do nome (nomes com S01E03 usam a temporada e o número). Depois é só enviar a legenda de cada um.</p>
      </div>
      {rows.length > 0 && (
        <ul className="space-y-1.5 text-sm">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              {r.status === "enviando" && <span className="w-32 overflow-hidden rounded-full bg-surface-2"><span className="block h-1.5 rounded-full bg-primary" style={{ width: `${Math.round(r.progress * 100)}%` }} /></span>}
              <span className={r.status === "erro" ? "text-xs text-ukred" : "text-xs text-muted"}>
                {r.status === "fila" ? "na fila" : r.status === "enviando" ? `${Math.round(r.progress * 100)}%` : r.status === "ok" ? `pronto (${r.message})` : r.message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
