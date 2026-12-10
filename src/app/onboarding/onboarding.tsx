"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Hand, ArrowLeft, Target } from "lucide-react";
import { Mascot } from "@/components/mascot/mascot";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { LevelBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { CEFR_INFO, CEFR_LEVELS, type Cefr } from "@/lib/cefr";
import { cn } from "@/lib/cn";

type Item = { id: string; level: Cefr; skill: string; prompt: string; context?: string; options: string[] };
type Step = "welcome" | "choose" | "test" | "self" | "result" | "goal";

export function Onboarding({ name, items }: { name: string; items: Item[] }) {
  const [step, setStep] = useState<Step>("welcome");
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [level, setLevel] = useState<Cefr | null>(null);
  const [perLevel, setPerLevel] = useState<{ level: Cefr; correct: number; total: number }[]>([]);
  const [goal, setGoal] = useState(10);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    // Salva o fuso horário do navegador (para sequência de dias e metas corretas)
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) void api("/api/profile", { json: { timezone: tz } }).catch(() => {});
  }, []);

  async function finishTest(final: Record<string, number>) {
    setBusy(true);
    try {
      const r = await api<{ level: Cefr; perLevel: typeof perLevel }>("/api/onboarding/placement", { json: { answers: final } });
      setLevel(r.level);
      setPerLevel(r.perLevel);
      setStep("result");
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    if (!level) return;
    setBusy(true);
    try {
      await api("/api/onboarding/level", { json: { level, dailyGoal: goal } });
      router.replace("/dashboard");
      router.refresh();
    } catch (e) {
      toast({ kind: "error", title: (e as Error).message });
      setBusy(false);
    }
  }

  if (step === "welcome") {
    return (
      <div className="flex animate-fade-up flex-col items-center text-center">
        <Mascot variant="wave" size={190} float priority />
        <h1 className="mt-6 font-display text-4xl font-bold tracking-tight">Oi{name ? `, ${name}` : ""}! Eu sou o Lumi.</h1>
        <p className="mt-3 max-w-md text-lg text-muted">Vou te ajudar a aprender inglês assistindo filmes e séries. A cada 10 minutos eu pauso e faço algumas perguntas sobre o que você ouviu.</p>
        <Button size="lg" className="mt-8" onClick={() => setStep("choose")}>Vamos começar</Button>
      </div>
    );
  }

  if (step === "choose") {
    return (
      <div className="animate-fade-up">
        <h1 className="font-display text-3xl font-bold tracking-tight">Qual é o seu nível de inglês?</h1>
        <p className="mt-2 text-muted">Assim os vídeos e as perguntas ficam no ponto certo para você.</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <button onClick={() => setStep("test")} className="rounded-2xl border border-primary/40 bg-primary-soft p-5 text-left transition hover:border-primary">
            <ClipboardCheck className="h-7 w-7 text-lilac" />
            <p className="mt-3 font-display text-lg font-semibold">Fazer o teste de nível</p>
            <p className="mt-1 text-sm text-muted">18 perguntas rápidas, cerca de 4 minutos. Recomendado.</p>
          </button>
          <button onClick={() => setStep("self")} className="rounded-2xl border border-line-strong bg-surface p-5 text-left transition hover:border-primary/50">
            <Hand className="h-7 w-7 text-muted" />
            <p className="mt-3 font-display text-lg font-semibold">Escolher meu nível</p>
            <p className="mt-1 text-sm text-muted">Se você já sabe seu nível (A1 a C2).</p>
          </button>
        </div>
      </div>
    );
  }

  if (step === "self") {
    return (
      <div className="animate-fade-up">
        <button onClick={() => setStep("choose")} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Voltar</button>
        <h1 className="font-display text-3xl font-bold tracking-tight">Escolha seu nível</h1>
        <div className="mt-6 grid gap-2.5">
          {CEFR_LEVELS.map((l) => (
            <button key={l} onClick={() => setLevel(l)} className={cn("flex items-center gap-4 rounded-2xl border p-4 text-left transition", level === l ? "border-primary bg-primary-soft" : "border-line-strong hover:border-primary/50")}>
              <LevelBadge level={l} className="text-sm" />
              <span><span className="font-semibold">{CEFR_INFO[l].name}</span><span className="block text-sm text-muted">{CEFR_INFO[l].description}</span></span>
            </button>
          ))}
        </div>
        <Button size="lg" className="mt-6 w-full" disabled={!level} onClick={() => setStep("goal")}>Continuar</Button>
      </div>
    );
  }

  if (step === "test") {
    const item = items[i];
    const picked = answers[item.id];
    return (
      <div className="animate-fade-up" key={item.id}>
        <div className="mb-6 flex items-center gap-4">
          <button onClick={() => (i === 0 ? setStep("choose") : setI(i - 1))} aria-label="Voltar" className="rounded-lg p-1.5 text-muted hover:bg-ink/5"><ArrowLeft className="h-5 w-5" /></button>
          <ProgressBar value={(i / items.length) * 100} label="Progresso do teste" />
          <span className="shrink-0 text-sm text-muted">{i + 1}/{items.length}</span>
        </div>
        {item.context && <pre className="mb-4 whitespace-pre-wrap rounded-2xl border border-line bg-surface-2 p-4 font-sans text-lg italic" lang="en">{item.context}</pre>}
        <h1 className="font-display text-2xl font-semibold">{item.prompt}</h1>
        <div className="mt-6 grid gap-2.5" role="radiogroup">
          {item.options.map((o, idx) => (
            <button key={idx} role="radio" aria-checked={picked === idx} onClick={() => setAnswers({ ...answers, [item.id]: idx })}
              className={cn("rounded-xl border px-4 py-3.5 text-left transition", picked === idx ? "border-primary bg-primary-soft" : "border-line-strong hover:border-primary/50")}>
              {o}
            </button>
          ))}
          <button onClick={() => { const a = { ...answers }; delete a[item.id]; setAnswers(a); if (i < items.length - 1) setI(i + 1); else void finishTest(a); }} className="mt-1 text-sm text-subtle hover:text-muted">Não sei</button>
        </div>
        <Button size="lg" className="mt-6 w-full" disabled={picked === undefined} loading={busy} onClick={() => (i < items.length - 1 ? setI(i + 1) : finishTest(answers))}>
          {i < items.length - 1 ? "Próxima" : "Ver meu nível"}
        </Button>
      </div>
    );
  }

  if (step === "result" && level) {
    return (
      <div className="flex animate-fade-up flex-col items-center text-center">
        <Mascot variant="laugh" size={160} float />
        <p className="mt-6 text-sm font-semibold uppercase tracking-wider text-lilac">Seu nível</p>
        <h1 className="mt-1 font-display text-5xl font-bold">{level} <span className="text-3xl text-muted">· {CEFR_INFO[level].name}</span></h1>
        <p className="mt-3 max-w-md text-muted">{CEFR_INFO[level].description}</p>
        <div className="mt-6 grid w-full max-w-md grid-cols-6 gap-1.5">
          {perLevel.map((p) => (
            <div key={p.level} className="text-center">
              <div className="h-14 overflow-hidden rounded-md bg-ink/[0.06]"><div className="w-full rounded-md bg-primary" style={{ height: `${(p.correct / p.total) * 100}%`, marginTop: `${100 - (p.correct / p.total) * 100}%` }} /></div>
              <span className="mt-1 block text-xs text-muted">{p.level}</span>
            </div>
          ))}
        </div>
        <p className="mt-4 max-w-md text-xs text-subtle">O Lumi vai ajustar a dificuldade com o tempo, com base nas suas respostas. Você também pode mudar o nível no perfil.</p>
        <Button size="lg" className="mt-8" onClick={() => setStep("goal")}>Continuar</Button>
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <Target className="h-8 w-8 text-lilac" />
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">Qual é a sua meta diária?</h1>
      <p className="mt-2 text-muted">Pouco todo dia vale mais do que muito de vez em quando.</p>
      <div className="mt-6 grid gap-2.5">
        {[[5, "Leve"], [10, "Regular"], [20, "Firme"], [30, "Intensa"]].map(([m, label]) => (
          <button key={m} onClick={() => setGoal(Number(m))} className={cn("flex items-center justify-between rounded-2xl border p-4 transition", goal === m ? "border-primary bg-primary-soft" : "border-line-strong hover:border-primary/50")}>
            <span className="font-semibold">{label}</span><span className="text-muted">{m} min por dia</span>
          </button>
        ))}
      </div>
      <p className="mt-4 rounded-xl bg-surface-2 p-3 text-sm text-muted">
        Com {goal} minutos por dia, em um mês são <b className="text-ink">{((goal * 30) / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} horas</b> de inglês de verdade, ouvindo filmes e séries.
      </p>
      <Button size="lg" className="mt-6 w-full" loading={busy} onClick={finish}>Começar a aprender</Button>
    </div>
  );
}
