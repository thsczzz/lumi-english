"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Volume2, Eye, Layers, ListChecks, CheckCircle2, XCircle } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Mascot } from "@/components/mascot/mascot";
import { ProgressBar } from "@/components/ui/progress";
import { useToast } from "@/components/ui/toast";
import { speak } from "@/components/player/glossary-panel";
import { api } from "@/lib/api";
import { GRADE_LABELS, type Grade } from "@/lib/srs";
import { relativeDays } from "@/lib/format";
import { cn } from "@/lib/cn";

type Card = { id: string; term: string; translation: string; context_meaning: string; example_en: string; example_pt: string; pronunciation: string; interval_days: number };
type QuizItem = { id: string; term: string; example: string; options: string[]; correctIndex: number };

export function Review({ due, totalWords, nextDue }: { due: Card[]; totalWords: number; nextDue: string | null }) {
  const [mode, setMode] = useState<"menu" | "cards" | "quiz" | "done">(due.length ? "menu" : "menu");
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [quiz, setQuiz] = useState<QuizItem[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const router = useRouter();
  const toast = useToast();

  async function grade(g: Grade) {
    const c = due[i];
    setBusy(true);
    try {
      const r = await api<{ achievements: { title: string }[] }>(`/api/vocabulary/${c.id}/review`, { json: { grade: g, mode: "flashcard" } });
      r.achievements.forEach((a) => toast({ kind: "achievement", title: "Conquista desbloqueada!", description: a.title }));
      setFlipped(false);
      if (i < due.length - 1) setI(i + 1); else { setMode("done"); router.refresh(); }
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function startQuiz() {
    setBusy(true);
    try {
      const r = await api<{ items: QuizItem[] }>("/api/vocabulary/quiz?size=8");
      setQuiz(r.items); setI(0); setScore(0); setPicked(null); setMode("quiz");
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function answerQuiz(idx: number) {
    if (picked !== null) return;
    const item = quiz[i];
    setPicked(idx);
    const correct = idx === item.correctIndex;
    if (correct) setScore((s) => s + 1);
    void api(`/api/vocabulary/${item.id}/review`, { json: { grade: correct ? 4 : 0, mode: "quiz" } }).catch(() => {});
  }

  if (totalWords === 0) {
    return <EmptyState title="Ainda não há palavras para revisar" description="Salve palavras clicando nas legendas enquanto assiste." mascot="sleep" action={<ButtonLink href="/catalogo">Ir para o catálogo</ButtonLink>} />;
  }

  if (mode === "menu") {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <button disabled={!due.length} onClick={() => { setI(0); setMode("cards"); }} className="rounded-3xl border border-primary/40 bg-primary-soft p-6 text-left transition hover:border-primary disabled:cursor-not-allowed disabled:border-line disabled:bg-surface disabled:opacity-70">
          <Layers className="h-8 w-8 text-lilac" />
          <p className="mt-4 font-display text-xl font-semibold">Revisão do dia</p>
          <p className="mt-1 text-sm text-muted">{due.length ? `${due.length} palavra(s) esperando por você.` : nextDue ? `Tudo em dia! Próxima revisão ${relativeDays(nextDue)}.` : "Tudo em dia!"}</p>
        </button>
        <button disabled={totalWords < 4 || busy} onClick={startQuiz} className="rounded-3xl border border-line-strong bg-surface p-6 text-left transition hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-60">
          <ListChecks className="h-8 w-8 text-ukblue" />
          <p className="mt-4 font-display text-xl font-semibold">Teste rápido</p>
          <p className="mt-1 text-sm text-muted">{totalWords < 4 ? "Salve pelo menos 4 palavras para liberar." : "8 perguntas de múltipla escolha com as suas palavras."}</p>
        </button>
      </div>
    );
  }

  if (mode === "done") {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center animate-fade-up">
        <Mascot variant="laugh" size={150} float />
        <h2 className="font-display text-3xl font-bold">Revisão concluída!</h2>
        <p className="text-muted">Volte amanhã para manter as palavras frescas na memória.</p>
        <div className="flex gap-2"><Button variant="outline" onClick={startQuiz} disabled={totalWords < 4}>Fazer um teste</Button><ButtonLink href="/catalogo">Assistir algo</ButtonLink></div>
      </div>
    );
  }

  if (mode === "quiz") {
    if (i >= quiz.length) {
      return (
        <div className="flex flex-col items-center gap-4 py-10 text-center animate-fade-up">
          <Mascot variant={score / quiz.length >= 0.7 ? "laugh" : "wave"} size={140} />
          <h2 className="font-display text-3xl font-bold">{score} de {quiz.length}</h2>
          <p className="text-muted">Os acertos e erros já atualizaram as datas de revisão.</p>
          <div className="flex gap-2"><Button variant="outline" onClick={() => setMode("menu")}>Voltar</Button><Button onClick={startQuiz}>Novo teste</Button></div>
        </div>
      );
    }
    const item = quiz[i];
    return (
      <div className="mx-auto max-w-xl animate-fade-up" key={item.id}>
        <ProgressBar value={(i / quiz.length) * 100} />
        <p className="mt-6 text-sm text-muted">O que significa…</p>
        <h2 className="mt-1 flex items-center gap-3 font-display text-4xl font-bold" lang="en">{item.term}<button onClick={() => speak(item.term)} aria-label="Ouvir" className="text-subtle hover:text-lilac"><Volume2 className="h-6 w-6" /></button></h2>
        {item.example && <p className="mt-2 italic text-muted" lang="en">{item.example}</p>}
        <div className="mt-6 grid gap-2.5">
          {item.options.map((o, idx) => (
            <button key={idx} onClick={() => answerQuiz(idx)} disabled={picked !== null}
              className={cn("flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition",
                picked === null ? "border-line-strong hover:border-primary/50" : idx === item.correctIndex ? "border-success/60 bg-success/10" : idx === picked ? "border-ukred/60 bg-ukred/10" : "border-line opacity-60")}>
              {o}
              {picked !== null && idx === item.correctIndex && <CheckCircle2 className="h-5 w-5 text-success" />}
              {picked === idx && idx !== item.correctIndex && <XCircle className="h-5 w-5 text-ukred" />}
            </button>
          ))}
        </div>
        {picked !== null && <Button className="mt-6 w-full" onClick={() => { setPicked(null); setI(i + 1); }}>{i < quiz.length - 1 ? "Próxima" : "Ver resultado"}</Button>}
      </div>
    );
  }

  const c = due[i];
  return (
    <div className="mx-auto max-w-xl animate-fade-up">
      <div className="mb-4 flex items-center gap-3"><ProgressBar value={(i / due.length) * 100} /><span className="shrink-0 text-sm text-muted">{i + 1}/{due.length}</span></div>
      <div className="relative min-h-72 ruled rounded-3xl border-2 border-ink bg-surface p-8 shadow-[6px_6px_0_var(--color-stamp)] text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-subtle">Você lembra?</p>
        <h2 className="mt-4 font-display text-5xl font-bold" lang="en">{c.term}</h2>
        <button onClick={() => speak(c.term)} className="mt-2 inline-flex items-center gap-1 text-sm text-muted hover:text-lilac"><Volume2 className="h-4 w-4" /> ouvir {c.pronunciation && <span className="font-mono text-xs">/{c.pronunciation.replace(/^\/|\/$/g, "")}/</span>}</button>
        {flipped ? (
          <div className="mt-6 animate-fade-up space-y-3 border-t border-line pt-6">
            <p className="text-2xl font-semibold text-lilac">{c.translation}</p>
            {c.context_meaning && <p className="text-sm text-muted">{c.context_meaning}</p>}
            {c.example_en && <p className="text-sm"><span className="italic" lang="en">{c.example_en}</span><span className="block text-muted">{c.example_pt}</span></p>}
          </div>
        ) : (
          <Button variant="secondary" className="mt-10" onClick={() => setFlipped(true)}><Eye className="h-4 w-4" /> Mostrar resposta</Button>
        )}
      </div>
      {flipped && (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {([0, 3, 4, 5] as Grade[]).map((g) => (
            <Button key={g} variant={g === 0 ? "danger" : g === 4 ? "primary" : "secondary"} disabled={busy} onClick={() => grade(g)} className="flex-col gap-0 py-2 h-auto">
              <span>{GRADE_LABELS[g]}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
