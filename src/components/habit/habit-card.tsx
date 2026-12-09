import Link from "next/link";
import { Flame, Shield, Repeat2, PartyPopper, Trophy } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ProgressBar, Ring } from "@/components/ui/progress";
import { ButtonLink } from "@/components/ui/button";
import { MAX_FREEZES, FREEZE_EVERY_DAYS } from "@/lib/gamification";
import { cn } from "@/lib/cn";
import { GoalPicker } from "./goal-picker";
import { ReminderButton } from "./reminder-button";

export type HabitData = {
  streak: number; longestStreak: number; studiedToday: boolean; streakAtRisk: boolean;
  freezes: number; freezesPending: number; nextMilestone: { target: number; remaining: number };
  todayMinutes: number; dailyGoal: number; dueReviews: number;
};

const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

/** O "motor" do hábito no Início: sequência, meta de hoje, protetor, próximo marco e revisão. */
export function HabitCard({ d }: { d: HabitData }) {
  const goalPct = Math.min(100, Math.round((d.todayMinutes / d.dailyGoal) * 100));
  const goalMet = d.todayMinutes >= d.dailyGoal;
  const left = Math.max(0, d.dailyGoal - d.todayMinutes);

  let headline: string;
  let tone: "ok" | "warn" | "neutral" = "neutral";
  if (goalMet) { headline = `Meta de hoje cumprida! Volte amanhã para chegar a ${dias(d.streak + (d.studiedToday ? 1 : 0))}.`; tone = "ok"; }
  else if (d.freezesPending > 0) { headline = `Você ficou ${dias(d.freezesPending)} sem estudar, mas o protetor salva sua sequência se você assistir hoje.`; tone = "warn"; }
  else if (d.streakAtRisk) { headline = `Assista ${left} min hoje para não perder sua sequência de ${dias(d.streak)}.`; tone = "warn"; }
  else if (d.studiedToday) { headline = `Sequência garantida hoje. Faltam ${left} min para bater a meta.`; tone = "ok"; }
  else headline = `Assista ${d.dailyGoal} minutos hoje para começar sua sequência.`;

  const milestonePct = Math.round(((d.nextMilestone.target - d.nextMilestone.remaining) / d.nextMilestone.target) * 100);

  return (
    <Card className="overflow-visible p-5 md:p-6" aria-label="Seu hábito de hoje">
      <div className="grid gap-6 md:grid-cols-[auto_1fr_auto] md:items-center">
        <div className="flex items-center gap-4">
          <Ring value={goalPct} size={84} stroke={8}>
            <span className="text-center leading-none"><b className="block font-display text-xl">{d.todayMinutes}</b><span className="text-[10px] text-muted">de {d.dailyGoal} min</span></span>
          </Ring>
          <div>
            <p className="flex items-center gap-1.5 font-display text-3xl leading-none">
              <Flame className={cn("h-7 w-7", d.streak > 0 ? "text-ukred" : "text-subtle")} />{d.streak}
            </p>
            <p className="mt-1 text-sm text-muted">{d.streak === 1 ? "dia seguido" : "dias seguidos"}</p>
          </div>
        </div>

        <div className="min-w-0 space-y-3">
          <p className={cn("flex items-start gap-2 font-semibold", tone === "warn" && "text-ukred", tone === "ok" && "text-success")}>
            {goalMet && <PartyPopper className="mt-0.5 h-5 w-5 shrink-0" />}{headline}
          </p>
          <div>
            <div className="mb-1 flex justify-between gap-2 text-xs text-muted">
              <span className="flex items-center gap-1"><Trophy className="h-3.5 w-3.5" /> Próximo marco: {dias(d.nextMilestone.target)} seguidos</span>
              <span>faltam {dias(d.nextMilestone.remaining)}</span>
            </div>
            <ProgressBar value={milestonePct} tone="warning" />
          </div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1" title={`Ganha 1 protetor a cada ${FREEZE_EVERY_DAYS} dias seguidos (máximo ${MAX_FREEZES})`}>
              {Array.from({ length: MAX_FREEZES }, (_, i) => (
                <Shield key={i} className={cn("h-4 w-4", i < d.freezes ? "fill-primary/20 text-primary" : "text-line-strong")} />
              ))}
              <span className="ml-1">{d.freezes === 1 ? "1 protetor de sequência" : `${d.freezes} protetores de sequência`}</span>
            </span>
            <span className="text-subtle">· cobre um dia que você esquecer · ganhe 1 a cada {FREEZE_EVERY_DAYS} dias seguidos</span>
            {d.longestStreak > d.streak && <span className="text-subtle">· recorde: {dias(d.longestStreak)}</span>}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-end">
          <GoalPicker value={d.dailyGoal} />
          <ReminderButton goal={d.dailyGoal} />
          {d.dueReviews > 0 && (
            <ButtonLink href="/revisao" size="sm"><Repeat2 className="h-4 w-4" /> Revisar {d.dueReviews} {d.dueReviews === 1 ? "palavra" : "palavras"}</ButtonLink>
          )}
        </div>
      </div>
      {d.dueReviews === 0 && d.studiedToday && !goalMet && (
        <p className="mt-4 text-xs text-subtle">Dica: <Link href="/catalogo" className="underline hover:text-ink">um episódio curto</Link> já completa a meta.</p>
      )}
    </Card>
  );
}
