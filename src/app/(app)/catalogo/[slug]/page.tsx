import { requirePaidPage } from "@/server/access";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Play, Lock, Subtitles, Volume2, Clock, Scale, ExternalLink, RotateCcw } from "lucide-react";
import { getUser, requirePageUser } from "@/server/auth";
import { getVideoBySlug, getSeriesEpisodes } from "@/server/data/catalog";
import { SeriesEpisodes, nextEpisode, epLabel } from "@/components/learning/series-episodes";
import { LevelBadge, Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { CEFR_INFO } from "@/lib/cefr";
import { formatDuration, KIND_LABELS, LANG_LABELS } from "@/lib/format";
import { formatClock } from "@/lib/vtt";
import { CoverImage } from "@/components/ui/cover-image";
import { getExclusivePlanName } from "@/server/sales";

const DIFF = ["", "Muito fácil", "Fácil", "Médio", "Difícil", "Muito difícil"];

export default async function VideoDetails({ params }: PageProps<"/catalogo/[slug]">) {
  const { slug } = await params;
  const user = await getUser();
  if (!user) redirect("/entrar");
  await requirePaidPage(user.id);
  const [, v, exclusivePlan] = await Promise.all([requirePageUser(), getVideoBySlug(user.id, slug), getExclusivePlanName()]);
  if (!v) notFound();
  const isSeries = v.kind === "series";
  const episodes = isSeries ? await getSeriesEpisodes(user.id, v.id) : [];
  const next = nextEpisode(episodes);
  const nextStarted = next?.progress && next.progress.position > 5 && !next.progress.completed;
  const started = v.progress && v.progress.position > 5 && !v.progress.completed;
  const hasSource = Boolean(v.license || v.source_name || v.attribution);

  return (
    <div className="animate-fade-up space-y-6">
      {v.seriesInfo ? (
        <Link href={`/catalogo/${v.seriesInfo.slug}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> {v.seriesInfo.title} · todos os episódios</Link>
      ) : (
        <Link href="/catalogo" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Catálogo</Link>
      )}
      <section className="relative overflow-hidden rounded-3xl border border-line">
        {v.cover_url && <CoverImage src={v.cover_url} className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/90 to-bg/40" />
        <div className={`relative grid gap-8 p-6 md:p-10 ${hasSource ? "md:grid-cols-[1.3fr_1fr]" : ""}`}>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <LevelBadge level={v.cefr_level} withName />
              <Badge>{KIND_LABELS[v.kind] ?? v.kind}</Badge>
              {v.category && <Badge>{v.category.name}</Badge>}
              {v.seriesInfo && <Badge>{epLabel(v.seriesInfo)}</Badge>}
              {isSeries && <Badge>{episodes.length} {episodes.length === 1 ? "episódio" : "episódios"}</Badge>}
              {v.is_demo && <Badge tone="blue">Conteúdo demonstrativo</Badge>}
            </div>
            <h1 className="mt-4 font-display text-4xl font-bold tracking-tight md:text-5xl">{v.title}</h1>
            {v.release_year && <p className="mt-1 text-muted">{v.release_year}</p>}
            <p className="mt-4 max-w-2xl leading-relaxed text-ink/85">{v.description}</p>
            <dl className="mt-6 grid max-w-lg grid-cols-2 gap-3 text-sm">
              {!isSeries && <div className="flex items-center gap-2 text-muted"><Clock className="h-4 w-4" /><dt className="sr-only">Duração</dt><dd>{formatDuration(v.duration_seconds)}</dd></div>}
              <div className="flex items-center gap-2 text-muted"><Volume2 className="h-4 w-4" /><dt className="sr-only">Áudio</dt><dd>Áudio em {LANG_LABELS[v.audio_language] ?? v.audio_language}</dd></div>
              {!isSeries && <div className="flex items-center gap-2 text-muted"><Subtitles className="h-4 w-4" /><dt className="sr-only">Legendas</dt><dd>{v.subtitles.length ? `Legendas: ${v.subtitles.map((s) => LANG_LABELS[s.language] ?? s.language).join(", ")}` : "Sem legendas"}</dd></div>}
              <div className="flex items-center gap-2 text-muted"><span className="font-semibold">⚡</span><dt className="sr-only">Dificuldade</dt><dd>Dificuldade: {DIFF[v.difficulty]}</dd></div>
            </dl>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isSeries ? (
                next ? (
                  <ButtonLink href={`/assistir/${next.slug}`} size="lg"><Play className="h-5 w-5 fill-white" /> {nextStarted ? "Continuar" : "Assistir"} {epLabel(next)}</ButtonLink>
                ) : episodes.length ? (
                  <ButtonLink href="/planos" size="lg"><Lock className="h-5 w-5" /> Liberar com o {exclusivePlan}</ButtonLink>
                ) : (
                  <p className="text-sm text-muted">Esta série ainda não tem episódios publicados.</p>
                )
              ) : v.locked ? (
                <ButtonLink href="/planos" size="lg"><Lock className="h-5 w-5" /> Liberar com o {exclusivePlan}</ButtonLink>
              ) : (
                <ButtonLink href={`/assistir/${v.slug}`} size="lg"><Play className="h-5 w-5 fill-white" /> {started ? `Continuar de ${formatClock(v.progress!.position)}` : v.progress?.completed ? "Assistir de novo" : "Começar a assistir"}</ButtonLink>
              )}
              {started && <ButtonLink href={`/assistir/${v.slug}?t=0`} variant="outline" size="lg"><RotateCcw className="h-4 w-4" /> Do início</ButtonLink>}
            </div>
            {!isSeries && v.progress && v.progress.pct > 0 && <div className="mt-4 max-w-sm"><ProgressBar value={v.progress.pct} /><p className="mt-1 text-xs text-subtle">{v.progress.pct}% assistido</p></div>}
          </div>
          {hasSource && <aside className="self-end rounded-2xl border border-line bg-surface/80 p-5 text-sm">
            <h2 className="flex items-center gap-2 font-semibold"><Scale className="h-4 w-4 text-lilac" /> Origem e licença</h2>
            <dl className="mt-3 space-y-2 text-muted">
              {v.license && <div><dt className="text-xs uppercase tracking-wide text-subtle">Licença</dt><dd>{v.license_url ? <a href={v.license_url} target="_blank" rel="noreferrer" className="text-lilac hover:underline">{v.license}</a> : v.license}</dd></div>}
              {v.attribution && <div><dt className="text-xs uppercase tracking-wide text-subtle">Créditos</dt><dd>{v.attribution}</dd></div>}
              {v.source_name && <div><dt className="text-xs uppercase tracking-wide text-subtle">Fonte</dt><dd><a href={v.source_url ?? "#"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-lilac hover:underline">{v.source_name} <ExternalLink className="h-3 w-3" /></a></dd></div>}
            </dl>
            <p className="mt-4 border-t border-line pt-3 text-xs text-subtle">Recomendado para {v.cefr_level}: {CEFR_INFO[v.cefr_level].description}</p>
          </aside>}
        </div>
      </section>
      {isSeries && episodes.length > 0 && <SeriesEpisodes episodes={episodes} seriesCover={v.cover_url} />}
    </div>
  );
}
