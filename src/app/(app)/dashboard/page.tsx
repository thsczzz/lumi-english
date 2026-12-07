import Link from "next/link";
import { Flame, Clock, BookOpenCheck, Target, Sparkles, Play, Repeat2, ChevronRight, Trophy } from "lucide-react";
import { requirePageUser } from "@/server/auth";
import { getDashboard } from "@/server/data/dashboard";
import { getCatalog, getRecommendations } from "@/server/data/catalog";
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
import { formatStudyTime, relativeDays } from "@/lib/format";
import { CoverImage } from "@/components/ui/cover-image";

export const metadata = { title: "Início" };

function greeting(tz: string) {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: tz }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function DashboardPage() {
  const { profile } = await requirePageUser();
  const [d, catalog] = await Promise.all([getDashboard(profile), getCatalog(profile.id)]);
  const level = profile.cefr_level ?? "A1";
  const recs = await getRecommendations(profile.id, level, catalog.videos);
  const goalPct = Math.round((d.todayMinutes / d.dailyGoal) * 100);
  const first = profile.full_name.split(" ")[0];

  const stats = [
    { icon: Clock, label: "Tempo total estudado", value: formatStudyTime(d.totalStudySeconds) },
    { icon: Play, label: "Minutos nesta semana", value: `${d.weekMinutes} min` },
    { icon: BookOpenCheck, label: "Palavras aprendidas", value: `${d.wordsLearned}`, hint: `${d.wordsSaved} salvas` },
    { icon: Target, label: "Taxa de acertos", value: d.accuracy === null ? "—" : `${d.accuracy}%`, hint: `${d.answered} respostas` },
  ];

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Saudação */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-surface-2 via-surface to-surface p-6 md:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/25 blur-[90px]" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex-1">
            <p className="text-sm text-muted">{greeting(profile.timezone)}{first ? "," : ""}</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight md:text-4xl">{first || "Que bom te ver"} 👋</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
              <LevelBadge level={level} withName />
              <span className="text-subtle">•</span>
              <span>Nível {d.progress.level} de progresso</span>
            </div>
            <div className="mt-4 max-w-sm">
              <div className="mb-1.5 flex justify-between text-xs text-muted"><span>{d.xp} XP</span><span>faltam {d.progress.needed - d.progress.intoLevel} XP</span></div>
              <ProgressBar value={d.progress.pct} label="Progresso até o próximo nível" />
            </div>
          </div>
          <div className="flex items-center gap-5">
            <div className="flex flex-col items-center gap-1.5">
              <Ring value={goalPct} size={88} stroke={8}>
                <span className="text-center"><span className="block font-display text-xl font-bold">{d.todayMinutes}</span><span className="block text-[10px] text-muted">/{d.dailyGoal} min</span></span>
              </Ring>
              <span className="text-xs text-muted">Meta de hoje</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div className="grid h-[88px] w-[88px] place-items-center rounded-full border border-ukred/30 bg-ukred/10">
                <span className="text-center"><Flame className="mx-auto h-6 w-6 text-ukred" /><span className="font-display text-xl font-bold">{d.streak}</span></span>
              </div>
              <span className="text-xs text-muted">{d.streak === 1 ? "dia seguido" : "dias seguidos"}</span>
            </div>
            <Mascot variant={goalPct >= 100 ? "music" : "wave"} size={110} className="hidden lg:block" float />
          </div>
        </div>
      </section>

      {profile.level_suggestion && profile.cefr_level && <LevelSuggestion current={profile.cefr_level} suggested={profile.level_suggestion} />}

      {/* Continuar */}
      {d.lastWatched && !d.lastWatched.completed ? (
        <Link href={`/assistir/${d.lastWatched.slug}`} className="group flex items-center gap-4 overflow-hidden rounded-2xl border border-line bg-surface p-3 transition hover:border-primary/40">
          {d.lastWatched.cover_url && <CoverImage src={d.lastWatched.cover_url} className="h-20 w-36 shrink-0 rounded-xl object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-lilac">Continuar assistindo</p>
            <p className="mt-1 truncate font-display text-lg font-semibold">{d.lastWatched.title}</p>
            <ProgressBar value={(d.lastWatched.position / Math.max(1, d.lastWatched.duration_seconds)) * 100} className="mt-2 max-w-md" />
          </div>
          <span className="mr-2 hidden h-11 w-11 place-items-center rounded-full bg-primary shadow-[var(--shadow-glow)] transition group-hover:scale-105 sm:grid"><Play className="ml-0.5 h-5 w-5 fill-white" /></span>
        </Link>
      ) : null}

      {/* Estatísticas */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Estatísticas">
        {stats.map(({ icon: Icon, label, value, hint }) => (
          <Card key={label} className="p-4">
            <Icon className="h-5 w-5 text-lilac" />
            <p className="mt-3 font-display text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted">{label}{hint ? <span className="text-subtle"> · {hint}</span> : null}</p>
          </Card>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Progresso semanal" subtitle="Minutos assistidos por dia (linha = sua meta)" action={<Link href="/progresso" className="text-sm text-lilac hover:underline">Detalhes</Link>} />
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

      {recs.length > 0 ? (
        <VideoRow title="Recomendado para você" subtitle={`Escolhidos para o nível ${level} (${CEFR_INFO[level].name}) e o seu histórico`} videos={recs} size="lg" />
      ) : (
        <EmptyState title="O catálogo ainda está vazio" description="Assim que um administrador publicar conteúdos, as recomendações aparecem aqui." mascot="sleep" />
      )}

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
      <p className="flex items-center gap-1.5 text-xs text-subtle"><Sparkles className="h-3.5 w-3.5" /> Dica: clique nas palavras sublinhadas da legenda durante o vídeo para ver o significado.</p>
    </div>
  );
}
