import Link from "next/link";
import { Play, Lock, CheckCircle2 } from "lucide-react";
import { ProgressBar } from "@/components/ui/progress";
import { CoverImage } from "@/components/ui/cover-image";
import { formatDuration } from "@/lib/format";
import type { SeriesEpisode } from "@/server/data/catalog";
import { cn } from "@/lib/cn";

/** Próximo episódio a assistir: o que está pela metade, senão o primeiro não concluído, senão o primeiro. */
export function nextEpisode(eps: SeriesEpisode[]) {
  const open = eps.filter((e) => !e.locked);
  return open.find((e) => e.progress && !e.progress.completed && e.progress.position > 5)
    ?? open.find((e) => !e.progress?.completed)
    ?? open[0] ?? null;
}

export const epLabel = (e: { season: number; episode_number: number }) => `T${e.season}:E${e.episode_number}`;

export function SeriesEpisodes({ episodes, seriesCover }: { episodes: SeriesEpisode[]; seriesCover: string | null }) {
  const seasons = [...new Set(episodes.map((e) => e.season))].sort((a, b) => a - b);
  const next = nextEpisode(episodes);
  return (
    <section className="space-y-8" aria-label="Episódios">
      {seasons.map((s) => {
        const list = episodes.filter((e) => e.season === s);
        return (
          <div key={s} className="space-y-3">
            <h2 className="flex items-baseline gap-3 font-display text-2xl">
              {seasons.length > 1 || s !== 1 ? `Temporada ${s}` : "Episódios"}
              <span className="font-sans text-sm text-muted">{list.length} {list.length === 1 ? "episódio" : "episódios"}</span>
            </h2>
            <ol className="space-y-3">
              {list.map((e) => {
                const isNext = next?.id === e.id;
                const watching = e.progress && !e.progress.completed && e.progress.pct > 0;
                return (
                  <li key={e.id}>
                    <Link
                      href={e.locked ? "/planos" : `/assistir/${e.slug}`}
                      className={cn("group flex gap-4 rounded-2xl border bg-surface p-3 transition hover:-translate-y-0.5 hover:border-ink hover:shadow-[4px_4px_0_var(--color-stamp)]",
                        isNext ? "border-ink shadow-[4px_4px_0_var(--color-stamp)]" : "border-line")}
                    >
                      <div className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-xl bg-surface-3 sm:w-48">
                        <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-primary to-night font-display text-3xl text-white">E{e.episode_number}</span>
                        {(e.cover_url ?? seriesCover) && <CoverImage src={(e.cover_url ?? seriesCover)!} lazy className="relative h-full w-full object-cover" fallback={null} />}
                        <span className="absolute inset-0 grid place-items-center bg-black/25 opacity-0 transition group-hover:opacity-100">
                          <span className="grid h-10 w-10 place-items-center rounded-full bg-primary"><Play className="ml-0.5 h-4 w-4 fill-white text-white" /></span>
                        </span>
                        <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">{formatDuration(e.duration_seconds)}</span>
                        {watching && <ProgressBar value={e.progress!.pct} className="absolute inset-x-0 bottom-0 h-1 rounded-none" label="Progresso" />}
                      </div>
                      <div className="min-w-0 flex-1 py-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-primary">Episódio {e.episode_number}</span>
                          {isNext && <span className="caption-tag">{watching ? "Continuar" : "Próximo"}</span>}
                          {e.progress?.completed && <span className="flex items-center gap-1 text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Assistido</span>}
                          {e.locked && <span className="flex items-center gap-1 text-warning"><Lock className="h-3.5 w-3.5" /> Exclusivo</span>}
                        </div>
                        <h3 className="mt-1 line-clamp-1 font-display text-lg">{e.title}</h3>
                        {e.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{e.description}</p>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </section>
  );
}
