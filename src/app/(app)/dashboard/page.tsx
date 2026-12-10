import { requirePaidPage } from "@/server/access";
import Link from "next/link";
import { Flame, Clock, BookOpenCheck, Target, Sparkles, Play, Repeat2, ChevronRight, Trophy, Info, RotateCcw } from "lucide-react";
import { requirePageUser, requireUserId } from "@/server/auth";
import { getDashboard } from "@/server/data/dashboard";
import { getCatalog, getRecommendations, type CatalogVideo } from "@/server/data/catalog";
import { Card, CardHeader } from "@/components/ui/card";
import { LevelBadge } from "@/components/ui/badge";
import { ProgressBar, Ring } from "@/components/ui/progress";
import { ButtonLink } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { EmptyState } from "@/components/ui/empty-state";
import { VideoRow } from "@/components/learning/video-card";
import { WeekChart } from "@/components/learning/week-chart";
import { LevelSuggestion } from "@/components/learning/level-suggestion";
import { CEFR_INFO } from "@/lib/cefr";
import { formatStudyTime, relativeDays, formatDuration, KIND_LABELS } from "@/lib/format";
import { formatClock } from "@/lib/vtt";
import { CoverImage } from "@/components/ui/cover-image";
import { UpgradeNudge } from "@/components/learning/upgrade-nudge";
import { getUserPlan, getUsageToday } from "@/server/plans";
import { getPlansForSale } from "@/server/sales";

export const metadata = { title: "Início" };

function greeting(tz: string) {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: tz }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function DashboardPage() {
  const uid = await requireUserId();
  await requirePaidPage(uid);
  const profileP = requirePageUser().then((r) => r.profile);
  const [profile, d, catalog, plan, forSale] = await Promise.all([profileP, getDashboard(uid, profileP), getCatalog(uid), getUserPlan(uid), getPlansForSale()]);
  // Lembrete de upgrade: só para assinantes de um plano abaixo do mais completo (admin não vê).
  const topPlan = forSale[forSale.length - 1];
  const canUpgrade = !profile.is_admin && plan.id !== "free" && topPlan && topPlan.id !== plan.id;
  const usedToday = canUpgrade ? (await getUsageToday(uid, profile.timezone)).activities ?? 0 : 0;
  const lockedTitles = catalog.videos.filter((v) => v.locked).length;
  const level = profile.cefr_level ?? "A1";
  const recs = getRecommendations(level, catalog);
  const goalPct = Math.round((d.todayMinutes / d.dailyGoal) * 100);
  const first = profile.full_name.split(" ")[0];

  // ---------- O que assistir agora ----------
  const byId = new Map(catalog.all.map((v) => [v.id, v]));
  const epOf = new Map(catalog.episodes.map((e) => [e.episode_id, e]));
  const seriesLabel = (v: CatalogVideo) => {
    const e = epOf.get(v.id);
    const s = e && byId.get(e.series_id);
    return e && s ? `${s.title} · T${e.season}:E${e.episode_number}` : null;
  };
  const recent = [...catalog.progress].sort((a, b) => String(b.last_watched_at).localeCompare(String(a.last_watched_at)));
  const inProgress = recent
    .map((p) => byId.get(p.video_id))
    .filter((v): v is CatalogVideo => Boolean(v && !v.locked && v.progress && !v.progress.completed && v.progress.position > 5));
  // Terminou um episódio? O próximo da série vira o destaque.
  let nextEp: CatalogVideo | null = null;
  const lastDone = recent[0] && byId.get(recent[0].video_id);
  const lastEp = lastDone?.progress?.completed ? epOf.get(lastDone.id) : undefined;
  if (lastEp) {
    const after = catalog.episodes.find((e) => e.series_id === lastEp.series_id &&
      (e.season > lastEp.season || (e.season === lastEp.season && e.episode_number > lastEp.episode_number)));
    const v = after && byId.get(after.episode_id);
    if (v && !v.locked && !v.progress?.completed) nextEp = v;
  }
  const hero: { v: CatalogVideo; tag: string } | null = inProgress[0]
    ? { v: inProgress[0], tag: "Continuar assistindo" }
    : nextEp ? { v: nextEp, tag: "Próximo episódio" }
    : recs[0] ? { v: recs[0], tag: d.lastWatched ? "Sugestão para agora" : "Comece por aqui" } : null;
  const heroLink = hero ? (hero.v.kind === "series" ? `/catalogo/${hero.v.slug}` : `/assistir/${hero.v.slug}`) : "/catalogo";
  const heroStarted = Boolean(hero?.v.progress && !hero.v.progress.completed && hero.v.progress.position > 5);
  const keepWatching = inProgress.filter((v) => v.id !== hero?.v.id);
  const recRow = recs.filter((v) => v.id !== hero?.v.id);
  const series = catalog.videos.filter((v) => v.kind === "series" && (v.episode_count ?? 0) > 0);
  const movies = catalog.videos.filter((v) => v.kind === "movie");
  const newest = [...catalog.videos].reverse().slice(0, 10);

  const stats = [
    { icon: Clock, label: "Tempo total estudado", value: formatStudyTime(d.totalStudySeconds) },
    { icon: Play, label: "Minutos nesta semana", value: `${d.weekMinutes} min` },
    { icon: BookOpenCheck, label: "Palavras aprendidas", value: `${d.wordsLearned}`, hint: `${d.wordsSaved} salvas` },
    { icon: Target, label: "Taxa de acertos", value: d.accuracy === null ? "—" : `${d.accuracy}%`, hint: `${d.answered} respostas` },
  ];

  return (
    <div className="space-y-10 animate-fade-up">
      {/* Saudação compacta: o foco da tela é assistir */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{greeting(profile.timezone)}{first ? "," : ""}</p>
          <h1 className="font-display text-3xl md:text-4xl"><span className="marker">{first || "Que bom te ver"}</span>, bora assistir?</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5">
            <Ring value={goalPct} size={22} stroke={4} />
            <b>{d.todayMinutes}</b><span className="text-muted">/ {d.dailyGoal} min hoje</span>
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5"><Flame className="h-4 w-4 text-ukred" /><b>{d.streak}</b><span className="text-muted">{d.streak === 1 ? "dia" : "dias"}</span></span>
          <LevelBadge level={level} withName />
        </div>
      </div>

      {canUpgrade && <UpgradeNudge used={usedToday} limit={plan.limits.activities ?? null} lockedTitles={lockedTitles} planName={topPlan.name} diffCents={null} />}

      {/* Destaque: o próximo vídeo */}
      {hero ? (
        <section className="group relative overflow-hidden rounded-3xl border-2 border-ink bg-night text-white shadow-[6px_6px_0_var(--color-stamp)]" aria-label={hero.tag}>
          <div className="relative min-h-[440px] w-full md:aspect-[21/9] md:max-h-[460px] md:min-h-[360px]">
            {hero.v.cover_url && <CoverImage src={hero.v.cover_url} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.02]" />}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f24] via-[#0b0f24]/55 to-transparent md:bg-gradient-to-r md:from-[#0b0f24] md:via-[#0b0f24]/70 md:to-transparent" />
            <Link href={heroLink} aria-label={`Assistir ${hero.v.title}`} className="absolute inset-0 z-[1]" />
            <div className="pointer-events-none absolute inset-0 z-[2] flex flex-col justify-end p-5 md:max-w-[60%] md:justify-center md:p-10">
              <span className="caption-tag self-start">{hero.tag}</span>
              {seriesLabel(hero.v) && <p className="mt-3 text-sm font-semibold text-white/75">{seriesLabel(hero.v)}</p>}
              <h2 className="mt-2 font-display text-3xl leading-tight md:text-5xl">{hero.v.title}</h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-white/70">
                <span>{KIND_LABELS[hero.v.kind] ?? hero.v.kind}</span><span>•</span><span>{hero.v.cefr_level}</span>
                {hero.v.kind !== "series" && <><span>•</span><span>{formatDuration(hero.v.duration_seconds)}</span></>}
              </p>
              {hero.v.description && !heroStarted && <p className="mt-3 line-clamp-2 hidden max-w-xl text-white/80 md:block">{hero.v.description}</p>}
              {heroStarted && (
                <div className="mt-4 max-w-md">
                  <ProgressBar value={hero.v.progress!.pct} label="Progresso" />
                  <p className="mt-1 text-xs text-white/70">{hero.v.progress!.pct}% assistido · parou em {formatClock(hero.v.progress!.position)}</p>
                </div>
              )}
              <div className="pointer-events-auto mt-5 flex flex-wrap gap-3">
                <ButtonLink href={heroLink} size="lg"><Play className="h-5 w-5 fill-white" /> {heroStarted ? `Continuar de ${formatClock(hero.v.progress!.position)}` : "Assistir agora"}</ButtonLink>
                {heroStarted && <ButtonLink href={`/assistir/${hero.v.slug}?t=0`} variant="outline" size="lg" className="border-white/40 text-white hover:bg-white/10"><RotateCcw className="h-4 w-4" /> Do início</ButtonLink>}
                <ButtonLink href={`/catalogo/${hero.v.slug}`} variant="outline" size="lg" className="hidden border-white/40 text-white hover:bg-white/10 sm:inline-flex"><Info className="h-4 w-4" /> Detalhes</ButtonLink>
              </div>
            </div>
            <span className="pointer-events-none absolute right-8 top-1/2 z-[2] hidden h-20 w-20 -translate-y-1/2 place-items-center rounded-full bg-primary shadow-[var(--shadow-glow)] transition group-hover:scale-110 md:grid"><Play className="ml-1 h-9 w-9 fill-white" /></span>
          </div>
        </section>
      ) : (
        <EmptyState title="O catálogo ainda está vazio" description="Assim que um administrador publicar conteúdos, eles aparecem aqui para você assistir." mascot="sleep" />
      )}

      {profile.level_suggestion && profile.cefr_level && <LevelSuggestion current={profile.cefr_level} suggested={profile.level_suggestion} />}

      {/* Prateleiras de vídeo */}
      <VideoRow title="Continuar assistindo" videos={keepWatching} />
      <VideoRow title="Recomendado para você" subtitle={`Escolhidos para o nível ${level} (${CEFR_INFO[level].name}) e o seu histórico`} videos={recRow} size="lg" />
      <VideoRow title="Séries" subtitle="Clique numa série para ver todos os episódios" videos={series} />
      <VideoRow title="Filmes" videos={movies} />
      {catalog.videos.length > 4 && <VideoRow title="Novidades no catálogo" videos={newest} />}
      <div className="flex justify-center">
        <ButtonLink href="/catalogo" variant="secondary">Ver o catálogo completo <ChevronRight className="h-4 w-4" /></ButtonLink>
      </div>

      {/* Progresso: secundário */}
      <section className="space-y-4 border-t border-line pt-8" aria-label="Seu progresso">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl">Seu progresso</h2>
            <p className="text-sm text-muted">Nível {d.progress.level} · {d.xp} XP · faltam {d.progress.needed - d.progress.intoLevel} XP para o próximo</p>
          </div>
          <Link href="/progresso" className="text-sm text-lilac hover:underline">Ver detalhes</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(({ icon: Icon, label, value, hint }) => (
            <Card key={label} className="flex items-center gap-3 p-3.5">
              <Icon className="h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="font-display text-xl leading-tight">{value}</p>
                <p className="truncate text-xs text-muted">{label}{hint ? <span className="text-subtle"> · {hint}</span> : null}</p>
              </div>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Card>
            <CardHeader title="Semana" subtitle="Minutos assistidos por dia (linha = sua meta)" />
            <div className="p-5"><WeekChart days={d.days} goal={d.dailyGoal} /></div>
          </Card>
          <Card>
            <CardHeader title="Próximas revisões" subtitle={d.dueReviews > 0 ? `${d.dueReviews} palavra(s) para revisar agora` : "Nada vencido agora"} />
            <div className="p-5">
              {d.nextReviews.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-4 text-center">
                  <Mascot variant="sleep" size={80} />
                  <p className="text-sm text-muted">Salve palavras das legendas enquanto assiste e elas aparecem aqui.</p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {d.nextReviews.map((w) => (
                    <li key={w.id} className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2 text-sm">
                      <span className="font-semibold">{w.term}<span className="ml-2 font-normal text-muted">{w.translation}</span></span>
                      <span className="text-xs text-subtle">{relativeDays(w.due_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {d.dueReviews > 0 && <ButtonLink href="/revisao" size="sm" className="mt-4 w-full"><Repeat2 className="h-4 w-4" /> Revisar agora</ButtonLink>}
            </div>
          </Card>
        </div>
        {d.recentAchievements.length > 0 && (
          <Card>
            <CardHeader title="Conquistas recentes" action={<Link href="/conquistas" className="flex items-center text-sm text-lilac hover:underline">Ver todas <ChevronRight className="h-4 w-4" /></Link>} />
            <div className="flex flex-wrap gap-3 p-5">
              {d.recentAchievements.map((a) => (
                <span key={a.slug} className="flex items-center gap-2 rounded-full border border-warning/30 bg-warning/10 px-3 py-1.5 text-sm"><Trophy className="h-4 w-4 text-warning" />{a.title}</span>
              ))}
            </div>
          </Card>
        )}
      </section>
      <p className="flex items-center gap-1.5 text-xs text-subtle"><Sparkles className="h-3.5 w-3.5" /> Dica: clique nas palavras sublinhadas da legenda durante o vídeo para ver o significado.</p>
    </div>
  );
}
