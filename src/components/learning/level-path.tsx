import { Check, Lock, MapPin } from "lucide-react";
import { CAN_DO, CEFR_INFO, LEVEL_UP_RULE, PATH_LEVELS, levelIndex, type Cefr } from "@/lib/cefr";
import { ProgressBar } from "@/components/ui/progress";
import { cn } from "@/lib/cn";

type Props = {
  /** Nível atual do aluno (sem ele, mostra a trilha "de vitrine", como na página inicial). */
  current?: Cefr | null;
  /** Conteúdos concluídos por nível. */
  completedByLevel?: Partial<Record<Cefr, number>>;
  /** Respostas recentes (últimas 60) para mostrar o caminho até o próximo nível. */
  recent?: { answers: number; accuracy: number | null };
  onDark?: boolean;
};

/** Trilha do A1 ao B2: onde o aluno está, o que vem depois e como subir. */
export function LevelPath({ current, completedByLevel = {}, recent, onDark }: Props) {
  const ci = current ? levelIndex(current) : -1;
  const beyond = current && !(PATH_LEVELS as readonly string[]).includes(current);
  const next = current ? PATH_LEVELS.find((l) => levelIndex(l) > ci) : undefined;
  const answersPct = recent ? Math.min(100, Math.round((recent.answers / LEVEL_UP_RULE.minAnswers) * 100)) : 0;

  return (
    <div className="space-y-5">
      <ol className="grid gap-3 md:grid-cols-4">
        {PATH_LEVELS.map((l, i) => {
          const li = levelIndex(l);
          const state = !current ? "open" : li < ci || beyond ? "done" : li === ci ? "here" : "next";
          const info = CAN_DO[l];
          return (
            <li key={l} className={cn(
              "relative rounded-2xl border p-4",
              onDark ? "border-white/15 bg-white/5" : "border-line bg-surface",
              state === "here" && (onDark ? "border-marker bg-white/10" : "border-2 border-ink shadow-[4px_4px_0_var(--color-marker)]"),
              state === "next" && "opacity-75",
            )}>
              <div className="flex items-center justify-between gap-2">
                <span className={cn("font-display text-2xl", state === "here" && !onDark && "marker")}>{l}</span>
                {state === "done" && <Check className="h-5 w-5 text-success" aria-label="Concluído" />}
                {state === "here" && <span className={cn("flex items-center gap-1 text-xs font-bold uppercase", onDark ? "text-marker" : "text-primary")}><MapPin className="h-3.5 w-3.5" /> Você está aqui</span>}
                {state === "next" && <Lock className={cn("h-4 w-4", onDark ? "text-white/40" : "text-subtle")} aria-label="Próximo" />}
                {state === "open" && <span className={cn("text-xs", onDark ? "text-white/50" : "text-subtle")}>Etapa {i + 1}</span>}
              </div>
              <p className="mt-1 font-semibold">{CEFR_INFO[l].name} · {info.goal}</p>
              <ul className={cn("mt-2 space-y-1 text-sm", onDark ? "text-white/70" : "text-muted")}>
                {info.items.map((t) => <li key={t} className="flex gap-1.5"><span aria-hidden>•</span>{t}</li>)}
              </ul>
              <p className={cn("mt-3 text-xs", onDark ? "text-white/50" : "text-subtle")}>Para assistir: {info.watch}</p>
              {current && (completedByLevel[l] ?? 0) > 0 && (
                <p className={cn("mt-1 text-xs font-semibold", onDark ? "text-white/70" : "text-ink")}>{completedByLevel[l]} conteúdo(s) concluído(s) neste nível</p>
              )}
            </li>
          );
        })}
      </ol>

      {current && next && recent && (
        <div className="rounded-2xl bg-surface-2 p-4">
          <p className="font-semibold">Como chegar ao {next} ({CEFR_INFO[next].name})</p>
          <p className="mt-1 text-sm text-muted">
            O Lumi sugere a troca de nível sozinho quando você acerta pelo menos {Math.round(LEVEL_UP_RULE.accuracy * 100)}% das últimas
            {" "}{LEVEL_UP_RULE.minAnswers} respostas, em {LEVEL_UP_RULE.minActivities} vídeos ou mais. Nada de prova: é só continuar assistindo.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted"><span>Respostas recentes</span><span>{Math.min(recent.answers, LEVEL_UP_RULE.minAnswers)} / {LEVEL_UP_RULE.minAnswers}</span></div>
              <ProgressBar value={answersPct} />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted"><span>Acertos recentes</span><span>{recent.accuracy === null ? "—" : `${recent.accuracy}%`} / {Math.round(LEVEL_UP_RULE.accuracy * 100)}%</span></div>
              <ProgressBar value={recent.accuracy ?? 0} tone={recent.accuracy !== null && recent.accuracy >= LEVEL_UP_RULE.accuracy * 100 ? "success" : "warning"} />
            </div>
          </div>
        </div>
      )}
      {beyond && <p className="text-sm text-muted">Você já passou da trilha principal. Continue com conteúdos mais rápidos e sem legenda.</p>}
    </div>
  );
}
