"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle, Play, RefreshCw, Sparkles, Quote, ChevronRight, AlertTriangle, Trophy } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Mascot } from "@/components/mascot/mascot";
import { ProgressBar } from "@/components/ui/progress";
import { useToast } from "@/components/ui/toast";
import { SKILL_LABELS, type Skill } from "@/lib/adaptive";
import { formatClock } from "@/lib/vtt";
import { cn } from "@/lib/cn";

type Answer = { selectedIndex: number; isCorrect: boolean; correctIndex: number; explanation: string; structureNote: string | null; examples: { en: string; pt: string }[] };
type Question = { id: string; position: number; skill: Skill; prompt: string; quote: string | null; quoteTime: number | null; options: string[]; answer: Answer | null };
type Activity = {
  id: string; status: string; errorMessage: string | null; checkpointIndex: number; segmentStart: number; segmentEnd: number; resumePosition: number;
  feedback: { message?: string; reason?: string; recommendation?: string; strengths?: Skill[]; weaknesses?: Skill[]; missedSkills?: Skill[] } | null;
  correctCount: number; xpAwarded: number; questions: Question[];
};

const LETTERS = ["A", "B", "C", "D"];

export function ActivityPanel({ activityId, onContinue }: { activityId: string; onContinue: (resumePosition: number) => void }) {
  const [act, setAct] = useState<Activity | null>(null);
  const [phase, setPhase] = useState<"loading" | "generating" | "questions" | "summary" | "skipped" | "failed" | "limit">("loading");
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [extra, setExtra] = useState<{ achievements: { title: string; description: string }[]; levelSuggestion: string | null } | null>(null);
  const toast = useToast();
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const load = useCallback(async () => {
    const a = await api<Activity>(`/api/activities/${activityId}`);
    if (!alive.current) return a;
    setAct(a);
    if (a.status === "ready") {
      const firstOpen = a.questions.findIndex((q) => !q.answer);
      setCurrent(firstOpen === -1 ? a.questions.length - 1 : firstOpen);
      setPhase("questions");
    } else if (a.status === "completed") setPhase("summary");
    else if (a.status === "skipped") setPhase("skipped");
    return a;
  }, [activityId]);

  const generate = useCallback(async () => {
    setPhase("generating");
    setError(null);
    try {
      let r = await api<{ status: string; error?: string }>(`/api/activities/${activityId}/generate`, { method: "POST" });
      // Outra aba/requisição está gerando: aguarda
      let tries = 0;
      while (r.status === "generating" && tries < 40 && alive.current) {
        await new Promise((res) => setTimeout(res, 2500));
        const a = await api<Activity>(`/api/activities/${activityId}`);
        r = { status: a.status, error: a.errorMessage ?? undefined };
        tries++;
      }
      if (r.status === "failed") { setError(r.error ?? "Falha ao carregar as perguntas."); setPhase("failed"); return; }
      await load();
    } catch (e) {
      const err = e as ApiError;
      setError(err.message);
      setPhase(err.code === "limit_reached" ? "limit" : "failed");
    }
  }, [activityId, load]);

  useEffect(() => {
    (async () => {
      try {
        const a = await load();
        if (a && ["pending", "failed", "generating"].includes(a.status)) await generate();
      } catch (e) {
        setError((e as Error).message);
        setPhase("failed");
      }
    })();
  }, [load, generate]);

  async function submit() {
    if (!act || picked === null) return;
    const q = act.questions[current];
    setSubmitting(true);
    try {
      const r = await api<Answer & { xp: number }>(`/api/activities/${act.id}/answer`, { json: { questionId: q.id, selectedIndex: picked } });
      setAct({ ...act, questions: act.questions.map((x, i) => (i === current ? { ...x, answer: r } : x)) });
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  async function next() {
    if (!act) return;
    setPicked(null);
    if (current < act.questions.length - 1) { setCurrent(current + 1); return; }
    setFinishing(true);
    try {
      const r = await api<{ activity: Activity; achievements: { title: string; description: string }[]; levelSuggestion: string | null }>(`/api/activities/${act.id}/complete`, { method: "POST" });
      setAct(r.activity);
      setExtra({ achievements: r.achievements, levelSuggestion: r.levelSuggestion });
      r.achievements.forEach((a) => toast({ kind: "achievement", title: "Conquista desbloqueada!", description: a.title }));
      setPhase("summary");
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
    } finally {
      setFinishing(false);
    }
  }

  async function skip() {
    try {
      const r = await api<{ resumePosition: number }>(`/api/activities/${activityId}/skip`, { method: "POST" });
      onContinue(r.resumePosition);
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
    }
  }

  const header = act && (
    <p className="text-xs font-semibold uppercase tracking-wider text-lilac">
      Pausa {act.checkpointIndex} · trecho {formatClock(act.segmentStart)}–{formatClock(act.segmentEnd)}
    </p>
  );

  if (phase === "loading" || phase === "generating") {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 py-6 text-center" aria-live="polite">
          <Mascot variant="happy" size={130} float />
          {header}
          <h2 className="font-display text-2xl font-bold">{phase === "loading" ? "Carregando…" : "Preparando suas perguntas"}</h2>
          <p className="max-w-sm text-sm text-muted">Separando as perguntas do trecho que você acabou de assistir.</p>
          <div className="mt-2 w-48"><div className="skeleton h-2 rounded-full" /></div>
        </div>
      </Shell>
    );
  }

  if (phase === "failed" || phase === "limit") {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <Mascot variant="sleep" size={120} />
          <h2 className="font-display text-2xl font-bold">{phase === "limit" ? "Você fez todas as atividades de hoje" : "Não consegui carregar as perguntas"}</h2>
          <p className="max-w-sm text-sm text-muted">{error}</p>
          {phase === "limit" && <p className="max-w-sm text-sm font-semibold">Quer continuar praticando agora? No plano mais completo as atividades não têm limite, e a troca vale na hora.</p>}
          <div className="flex flex-wrap justify-center gap-2">
            {phase === "failed" && <Button onClick={generate}><RefreshCw className="h-4 w-4" /> Tentar de novo</Button>}
            {phase === "limit" && <ButtonLink href="/planos?de=limite">Liberar atividades sem limite</ButtonLink>}
            <Button variant="ghost" onClick={skip}><Play className="h-4 w-4" /> Continuar sem perguntas</Button>
          </div>
        </div>
      </Shell>
    );
  }

  if (phase === "skipped" && act) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <Mascot variant="wave" size={120} />
          {header}
          <h2 className="font-display text-2xl font-bold">Trecho sem diálogos</h2>
          <p className="max-w-sm text-sm text-muted">{act.feedback?.message ?? "Sem perguntas desta vez."}</p>
          <Button onClick={() => onContinue(act.resumePosition)}><Play className="h-4 w-4 fill-white" /> Continuar assistindo</Button>
        </div>
      </Shell>
    );
  }

  if (!act) return null;

  if (phase === "summary") {
    const total = act.questions.length;
    const pct = total ? Math.round((act.correctCount / total) * 100) : 0;
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 text-center">
          <Mascot variant={pct >= 80 ? "laugh" : "wave"} size={120} />
          {header}
          <h2 className="font-display text-3xl font-bold">{pct === 100 ? "Perfeito!" : pct >= 60 ? "Muito bem!" : "Bom treino!"}</h2>
          <p className="text-muted">Você acertou <b className="text-ink">{act.correctCount} de {total}</b> · <span className="text-lilac">+{act.xpAwarded} XP</span></p>
          {act.feedback?.recommendation && <p className="max-w-md rounded-xl bg-surface-2 px-4 py-3 text-sm">{act.feedback.recommendation}</p>}
          {extra?.achievements.map((a) => (
            <p key={a.title} className="flex items-center gap-2 rounded-full border border-warning/30 bg-warning/10 px-3 py-1.5 text-sm"><Trophy className="h-4 w-4 text-warning" /> {a.title}</p>
          ))}
          {extra?.levelSuggestion && <p className="text-sm text-lilac">Seu desempenho indica que talvez seja hora de mudar para o nível {extra.levelSuggestion}. Veja no início.</p>}
          <Button size="lg" className="mt-2" onClick={() => onContinue(act.resumePosition)}><Play className="h-5 w-5 fill-white" /> Continuar de {formatClock(act.resumePosition)}</Button>
        </div>
      </Shell>
    );
  }

  const q = act.questions[current];
  const answered = q.answer;
  return (
    <Shell wide>
      <div className="flex items-center justify-between gap-3">
        {header}
        <span className="text-xs text-muted">{current + 1} / {act.questions.length}</span>
      </div>
      <ProgressBar value={((current + (answered ? 1 : 0)) / act.questions.length) * 100} className="mt-2" />
      <div className="mt-5 flex items-center gap-2"><Badge tone="primary">{SKILL_LABELS[q.skill]}</Badge></div>
      {q.quote && (
        <blockquote className="mt-4 flex gap-3 rounded-2xl border border-line bg-surface-2 p-4">
          <Quote className="h-5 w-5 shrink-0 text-lilac" />
          <div>
            <p className="text-lg italic leading-snug">{q.quote}</p>
            {q.quoteTime !== null && <p className="mt-1 text-xs text-subtle">{formatClock(q.quoteTime)}</p>}
          </div>
        </blockquote>
      )}
      <h2 className="mt-4 font-display text-xl font-semibold leading-snug">{q.prompt}</h2>
      <div className="mt-3 grid gap-2.5" role="radiogroup" aria-label="Opções">
        {q.options.map((opt, i) => {
          const isCorrect = answered && i === answered.correctIndex;
          const isWrongPick = answered && i === answered.selectedIndex && !answered.isCorrect;
          const isPicked = !answered && picked === i;
          return (
            <button key={i} role="radio" aria-checked={isPicked || (answered?.selectedIndex === i)} disabled={!!answered}
              onClick={() => setPicked(i)}
              className={cn("flex items-center gap-3 rounded-xl border px-4 py-2.5 text-left transition",
                isCorrect ? "border-success/60 bg-success/10" : isWrongPick ? "border-ukred/60 bg-ukred/10" : isPicked ? "border-primary bg-primary-soft" : "border-line-strong hover:border-primary/50 hover:bg-ink/[0.03]",
                answered && !isCorrect && !isWrongPick && "opacity-60")}>
              <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg text-sm font-bold", isCorrect ? "bg-success text-black" : isWrongPick ? "bg-ukred text-white" : isPicked ? "bg-primary text-white" : "bg-surface-3 text-muted")}>{LETTERS[i]}</span>
              <span className="flex-1">{opt}</span>
              {isCorrect && <CheckCircle2 className="h-5 w-5 text-success" />}
              {isWrongPick && <XCircle className="h-5 w-5 text-ukred" />}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className={cn("mt-5 animate-fade-up rounded-2xl border p-4", answered.isCorrect ? "border-success/30 bg-success/[0.07]" : "border-ukred/30 bg-ukred/[0.07]")} aria-live="polite">
          <p className={cn("font-semibold", answered.isCorrect ? "text-success" : "text-[#ff8f99]")}>
            {answered.isCorrect ? "Correto! 🎉" : `Quase! A resposta certa é a ${LETTERS[answered.correctIndex]}.`}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink/90">{answered.explanation}</p>
          {answered.structureNote && <p className="mt-2 text-sm text-muted"><span className="font-semibold text-lilac">Estrutura:</span> {answered.structureNote}</p>}
          {answered.examples?.length > 0 && (
            <ul className="mt-3 space-y-1.5 text-sm">
              {answered.examples.map((ex, i) => (
                <li key={i} className="rounded-lg bg-surface-2 px-3 py-2"><span className="italic">{ex.en}</span><span className="block text-muted">{ex.pt}</span></li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-6 flex justify-end">
        {!answered ? (
          <Button onClick={submit} disabled={picked === null} loading={submitting}>Confirmar resposta</Button>
        ) : (
          <Button onClick={next} loading={finishing}>
            {current < act.questions.length - 1 ? <>Próxima <ChevronRight className="h-4 w-4" /></> : <><Sparkles className="h-4 w-4" /> Ver resultado</>}
          </Button>
        )}
      </div>
    </Shell>
  );
}

function Shell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={cn("max-h-full w-full overflow-y-auto rounded-3xl border border-line-strong bg-surface/97 p-6 shadow-2xl animate-pop md:p-7", wide ? "max-w-2xl" : "max-w-lg")}>
      {children}
    </div>
  );
}

export function ActivityErrorNote({ message }: { message: string }) {
  return <p className="flex items-center gap-2 text-sm text-warning"><AlertTriangle className="h-4 w-4" />{message}</p>;
}

