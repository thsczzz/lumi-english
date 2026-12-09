import { requirePaidPage } from "@/server/access";
import Link from "next/link";
import { requirePageUser, requireUserId } from "@/server/auth";
import { createAdminClient } from "@/server/supabase/server";
import { getSkillStats } from "@/server/learning/activities";
import { getDashboard } from "@/server/data/dashboard";
import { getUserPlan } from "@/server/plans";
import { Card, CardHeader } from "@/components/ui/card";
import { LevelBadge, Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { WeekChart } from "@/components/learning/week-chart";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { SKILLS, SKILL_LABELS, strengthsAndWeaknesses } from "@/lib/adaptive";
import { formatClock } from "@/lib/vtt";
import { formatStudyTime } from "@/lib/format";
import type { Cefr } from "@/lib/cefr";
import { LevelPath } from "@/components/learning/level-path";

export const metadata = { title: "Progresso" };

export default async function ProgressPage() {
  const uid = await requireUserId();
  await requirePaidPage(uid);
  const profileP = requirePageUser().then((r) => r.profile);
  const db = createAdminClient();
  const [profile, stats, d, plan, { data: activities }, { data: history }, { data: levels }, { data: doneByLevel }, { data: recentAnswers }] = await Promise.all([
    profileP,
    getSkillStats(uid),
    getDashboard(uid, profileP),
    getUserPlan(uid),
    db.from("learning_activities").select("id,checkpoint_index,segment_start,segment_end,status,correct_count,question_count,completed_at,created_at,videos(title,slug)").eq("user_id", uid).order("created_at", { ascending: false }).limit(20),
    db.from("viewing_progress").select("position_seconds,completed,last_watched_at,total_credited_seconds,videos(title,slug,duration_seconds)").eq("user_id", uid).order("last_watched_at", { ascending: false }).limit(20),
    db.from("user_levels").select("level,source,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(10),
    db.from("viewing_progress").select("videos(cefr_level)").eq("user_id", uid).eq("completed", true),
    db.from("user_answers").select("is_correct").eq("user_id", uid).order("answered_at", { ascending: false }).limit(60),
  ]);
  const completedByLevel: Partial<Record<Cefr, number>> = {};
  for (const r of (doneByLevel ?? []) as unknown as { videos: { cefr_level: Cefr } | null }[]) {
    if (r.videos) completedByLevel[r.videos.cefr_level] = (completedByLevel[r.videos.cefr_level] ?? 0) + 1;
  }
  const ra = recentAnswers ?? [];
  const recent = { answers: ra.length, accuracy: ra.length ? Math.round((ra.filter((a) => a.is_correct).length / ra.length) * 100) : null };
  const { strengths, weaknesses } = strengthsAndWeaknesses(stats);
  const full = Boolean(plan.features.full_stats);
  const SOURCE: Record<string, string> = { placement: "Teste de nível", self: "Escolha própria", adaptive: "Ajuste pelo desempenho", admin: "Ajuste manual" };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Seu progresso</h1>
          <p className="mt-1 text-muted">Tempo total estudado: {formatStudyTime(d.totalStudySeconds)} · {d.answered} respostas · {d.accuracy ?? "—"}{d.accuracy !== null && "%"} de acertos</p>
        </div>
        {profile.cefr_level && <LevelBadge level={profile.cefr_level} withName className="text-sm" />}
      </div>

      <Card>
        <CardHeader title="Sua trilha: do A1 ao B2" subtitle="O caminho até entender séries e filmes em inglês, etapa por etapa" />
        <div className="p-5"><LevelPath current={profile.cefr_level} completedByLevel={completedByLevel} recent={recent} /></div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Habilidades" subtitle="Acertos recentes por tipo de pergunta" />
          <div className="space-y-4 p-5">
            {SKILLS.map((s) => {
              const st = stats.find((x) => x.skill === s);
              const pct = st ? Math.round(st.recentAccuracy * 100) : 0;
              return (
                <div key={s}>
                  <div className="mb-1.5 flex justify-between text-sm"><span>{SKILL_LABELS[s]}</span><span className="text-muted">{st ? `${pct}% · ${st.attempts} perguntas` : "sem dados ainda"}</span></div>
                  <ProgressBar value={st ? pct : 0} tone={st && pct < 60 ? "warning" : "primary"} />
                </div>
              );
            })}
            <div className="flex flex-wrap gap-2 pt-2 text-sm">
              {strengths.map((s) => <Badge key={s} tone="success">Ponto forte: {SKILL_LABELS[s]}</Badge>)}
              {weaknesses.map((s) => <Badge key={s} tone="warning">Reforçando: {SKILL_LABELS[s]}</Badge>)}
              {!strengths.length && !weaknesses.length && <p className="text-xs text-subtle">Responda mais algumas atividades para o Lumi identificar seus pontos fortes e dificuldades.</p>}
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Últimos 7 dias" subtitle={`${d.weekMinutes} minutos assistidos · meta diária de ${d.dailyGoal} min`} />
          <div className="p-5"><WeekChart days={d.days} goal={d.dailyGoal} /></div>
        </Card>
      </div>

      {full ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Atividades recentes" />
            <ul className="divide-y divide-line p-2">
              {(activities ?? []).length === 0 && <li className="p-4 text-sm text-subtle">Nenhuma atividade ainda.</li>}
              {(activities ?? []).map((a) => {
                const v = a.videos as unknown as { title: string; slug: string } | null;
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-3 text-sm">
                    <div className="min-w-0"><p className="truncate font-medium">{v?.title}</p><p className="text-xs text-subtle">Pausa {a.checkpoint_index} · {formatClock(Number(a.segment_start))}–{formatClock(Number(a.segment_end))}</p></div>
                    {a.status === "completed" ? <Badge tone={a.correct_count / Math.max(1, a.question_count) >= 0.6 ? "success" : "warning"}>{a.correct_count}/{a.question_count}</Badge> : <Badge>{a.status === "skipped" ? "sem perguntas" : "em aberto"}</Badge>}
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Histórico de vídeos" />
            <ul className="divide-y divide-line p-2">
              {(history ?? []).length === 0 && <li className="p-4 text-sm text-subtle">Você ainda não assistiu nada.</li>}
              {(history ?? []).map((h, i) => {
                const v = h.videos as unknown as { title: string; slug: string; duration_seconds: number } | null;
                return (
                  <li key={i} className="px-3 py-3 text-sm">
                    <div className="flex justify-between gap-3"><Link href={`/catalogo/${v?.slug}`} className="truncate font-medium hover:text-lilac">{v?.title}</Link>{h.completed ? <Badge tone="success">Concluído</Badge> : <span className="text-xs text-subtle">{formatClock(Number(h.position_seconds))}</span>}</div>
                    <ProgressBar value={(Number(h.position_seconds) / Math.max(1, v?.duration_seconds ?? 1)) * 100} className="mt-2 h-1" />
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title="Histórico de nível" />
            <ul className="flex flex-wrap gap-3 p-5 text-sm">
              {(levels ?? []).map((l, i) => (
                <li key={i} className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2"><LevelBadge level={l.level as Cefr} /> <span className="text-muted">{SOURCE[l.source] ?? l.source} · {new Date(l.created_at).toLocaleDateString("pt-BR")}</span></li>
              ))}
            </ul>
          </Card>
        </div>
      ) : (
        <EmptyState mascot="wave" title="Estatísticas completas no Premium" description="Histórico de atividades, de vídeos e de nível ficam disponíveis no plano Premium." action={<ButtonLink href="/planos">Ver planos</ButtonLink>} />
      )}
    </div>
  );
}
