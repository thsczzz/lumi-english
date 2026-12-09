"use client";
import { useState } from "react";
import { Check, X } from "lucide-react";
import type { ClozeQuestion } from "@/lib/byo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/** Pausa com perguntas "complete a fala", montadas da própria legenda (sem IA). */
export function ClozeQuiz({ questions, companion, onDone }: { questions: ClozeQuestion[]; companion: boolean; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const q = questions[step];
  const finished = step >= questions.length;

  function choose(opt: string) {
    if (picked) return;
    setPicked(opt);
    if (opt === q.answer) setRight((r) => r + 1);
  }
  function next() {
    setPicked(null);
    setStep((s) => s + 1);
  }

  return (
    <div role="dialog" aria-label="Pausa para praticar" className="w-full max-w-xl animate-pop rounded-2xl border border-line-strong bg-surface p-5 text-left text-ink shadow-2xl">
      <p className="text-xs font-semibold uppercase tracking-wider text-lilac">Pausa para praticar</p>
      {companion && !finished && step === 0 && !picked && (
        <p className="mt-1 text-xs text-muted">Pause o filme no seu streaming também. O relógio do Lumi já parou.</p>
      )}
      {!finished ? (
        <>
          <h3 className="mt-2 font-display text-xl font-bold">Complete a fala ({step + 1}/{questions.length})</h3>
          <p className="mt-3 rounded-xl bg-surface-2 p-3 text-lg" lang="en">
            {q.before}
            <span className={cn("mx-0.5 inline-block min-w-16 rounded border-b-2 px-1 text-center font-semibold", picked ? (picked === q.answer ? "border-success text-success" : "border-ukred text-ukred") : "border-ink/40 text-transparent")}>
              {picked ? q.answer : "____"}
            </span>
            {q.after}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {q.options.map((opt) => {
              const isAnswer = opt === q.answer;
              const state = picked ? (isAnswer ? "right" : opt === picked ? "wrong" : "idle") : "idle";
              return (
                <button key={opt} type="button" onClick={() => choose(opt)} disabled={Boolean(picked)} lang="en"
                  className={cn("flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-semibold transition",
                    state === "right" && "border-success bg-success/10 text-success",
                    state === "wrong" && "border-ukred bg-ukred/10 text-ukred",
                    state === "idle" && "border-line-strong hover:bg-surface-2")}>
                  {state === "right" && <Check className="h-4 w-4" />}{state === "wrong" && <X className="h-4 w-4" />}{opt}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex justify-between gap-2">
            <Button variant="ghost" onClick={onDone}>Pular</Button>
            <Button onClick={next} disabled={!picked}>{step + 1 < questions.length ? "Próxima" : "Ver resultado"}</Button>
          </div>
        </>
      ) : (
        <>
          <h3 className="mt-2 font-display text-xl font-bold">Você acertou {right} de {questions.length}</h3>
          <p className="mt-1 text-sm text-muted">{right === questions.length ? "Excelente! Seu ouvido está afiado." : "Dica: use “Repetir fala” e preste atenção nas palavras que escaparam."}</p>
          <Button className="mt-4 w-full" onClick={onDone}>Continuar assistindo</Button>
        </>
      )}
    </div>
  );
}
