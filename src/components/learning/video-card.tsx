import Link from "next/link";
import { Lock, Play, CheckCircle2, Subtitles } from "lucide-react";
import { LevelBadge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { formatDuration, KIND_LABELS } from "@/lib/format";
import type { CatalogVideo } from "@/server/data/catalog";
import { cn } from "@/lib/cn";
import { CoverImage } from "@/components/ui/cover-image";

const DIFF = ["", "Muito fácil", "Fácil", "Médio", "Difícil", "Muito difícil"];

export function VideoCard({ video, size = "md" }: { video: CatalogVideo; size?: "md" | "lg" }) {
  return (
    <Link
      href={`/catalogo/${video.slug}`}
      className={cn("group relative block shrink-0 overflow-hidden rounded-2xl border border-line bg-surface-2 transition duration-300 shadow-[var(--shadow-card)] hover:-translate-y-1 hover:border-ink hover:shadow-[4px_4px_0_var(--color-stamp)]",
        size === "lg" ? "w-[300px] sm:w-[340px]" : "w-[240px] sm:w-[270px]")}
    >
      <div className="relative aspect-video overflow-hidden bg-surface-3">
        {video.cover_url ? (
          <CoverImage src={video.cover_url} lazy className="h-full w-full object-cover transition duration-500 group-hover:scale-105" fallback={<CoverFallback title={video.title} seed={video.slug} />} />
        ) : (
          <CoverFallback title={video.title} seed={video.slug} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
        <div className="absolute left-2.5 top-2.5 flex gap-1.5">
          <LevelBadge level={video.cefr_level} />
          {video.is_demo && <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/80">Demo</span>}
        </div>
        {video.locked && (
          <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-warning"><Lock className="h-3 w-3" /> Exclusivo</span>
        )}
        {video.progress?.completed && (
          <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-success"><CheckCircle2 className="h-3 w-3" /> Assistido</span>
        )}
        <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">{video.kind === "series" ? `${video.episode_count ?? 0} ${video.episode_count === 1 ? "episódio" : "episódios"}` : formatDuration(video.duration_seconds)}</span>
        <span className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary/90 shadow-[var(--shadow-glow)]"><Play className="ml-0.5 h-5 w-5 fill-white" /></span>
        </span>
      </div>
      {video.progress && !video.progress.completed && video.progress.pct > 0 && <ProgressBar value={video.progress.pct} className="h-1 rounded-none" label="Progresso" />}
      <div className="p-3.5">
        <h3 className="line-clamp-1 font-display font-semibold">{video.title}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
          <span>{KIND_LABELS[video.kind] ?? video.kind}</span>
          {video.category && <><span className="text-subtle">•</span><span>{video.category.name}</span></>}
          <span className="text-subtle">•</span><span>{DIFF[video.difficulty]}</span>
          {video.subtitle_languages.length > 0 && <span className="ml-auto flex items-center gap-1 text-subtle" title="Legendas"><Subtitles className="h-3.5 w-3.5" />{video.subtitle_languages.map((l) => l.toUpperCase()).join(" · ")}</span>}
        </p>
      </div>
    </Link>
  );
}

export function VideoRow({ title, subtitle, videos, size }: { title: string; subtitle?: string; videos: CatalogVideo[]; size?: "md" | "lg" }) {
  if (!videos.length) return null;
  return (
    <section className="space-y-3" aria-label={title}>
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:-mx-8 md:px-8">
        {videos.map((v) => (
          <div key={v.id} className="snap-start"><VideoCard video={v} size={size} /></div>
        ))}
      </div>
    </section>
  );
}

/** Capa substituta quando a imagem não existe ou não carrega: cartão com o título. */
function CoverFallback({ title, seed }: { title: string; seed: string }) {
  // Paleta da marca: cobalto, marinho, vermelho e mostarda, escolhida pelo slug.
  const palette = [["#3a5bdc", "#1f339a"], ["#151a36", "#2a3470"], ["#d22b3c", "#7d1420"], ["#2c4bc8", "#151a36"], ["#b86e00", "#5c3700"]];
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] = palette[h % palette.length];
  return (
    <div className="flex h-full items-center justify-center p-6 text-center" style={{ background: `linear-gradient(140deg, ${a}, ${b})` }}>
      <span className="font-display text-xl leading-tight text-white">{title}</span>
    </div>
  );
}
