"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Film, Tv, Upload, Play, Pause, RotateCcw, RotateCw, Repeat, Maximize, Minimize, ShieldCheck, ArrowLeft, Clock } from "lucide-react";
import { activeCueIndex, formatClock, type Cue } from "@/lib/vtt";
import { buildClozeQuiz, parseClockInput, parseSubtitleBytes, tokenize, normalizeWord, type ClozeQuestion } from "@/lib/byo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { WordPanel } from "./word-panel";
import { ClozeQuiz } from "./quiz";

type Mode = "file" | "companion";
type SubMode = "en" | "both" | "pt" | "off";
type Setup = { mode: Mode; videoUrl: string | null; videoName: string; en: Cue[]; pt: Cue[]; subName: string };

async function readCues(file: File): Promise<Cue[]> {
  return parseSubtitleBytes(await file.arrayBuffer());
}

export function ByoStudio() {
  const [setup, setSetup] = useState<Setup | null>(null);
  useEffect(() => () => { if (setup?.videoUrl) URL.revokeObjectURL(setup.videoUrl); }, [setup]);
  if (!setup) return <SetupScreen onReady={setSetup} />;
  return <Study setup={setup} onExit={() => setSetup(null)} />;
}

// ---------------------------------------------------------------- Escolha dos arquivos
function SetupScreen({ onReady }: { onReady: (s: Setup) => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<Mode>("file");
  const [video, setVideo] = useState<File | null>(null);
  const [en, setEn] = useState<{ name: string; cues: Cue[] } | null>(null);
  const [pt, setPt] = useState<{ name: string; cues: Cue[] } | null>(null);

  async function pickSub(file: File | undefined, set: (v: { name: string; cues: Cue[] } | null) => void) {
    if (!file) return;
    const cues = await readCues(file).catch(() => []);
    if (!cues.length) {
      toast({ kind: "error", title: "Não consegui ler essa legenda", description: "Use um arquivo .srt ou .vtt." });
      set(null);
      return;
    }
    set({ name: file.name, cues });
  }

  const ready = Boolean(en) && (mode === "companion" || Boolean(video));

  function start() {
    if (!en) return;
    onReady({
      mode,
      videoUrl: mode === "file" && video ? URL.createObjectURL(video) : null,
      videoName: mode === "file" && video ? video.name.replace(/\.[^.]+$/, "") : "Assistindo no streaming",
      en: en.cues,
      pt: pt?.cues ?? [],
      subName: en.name,
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Traga seu filme</h1>
        <p className="mt-1 text-muted">Estude inglês com qualquer filme ou série que você já tem. O Lumi coloca a legenda com palavras clicáveis, salva o vocabulário e faz pausas com perguntas.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <ModeCard active={mode === "file"} onClick={() => setMode("file")} icon={<Film className="h-6 w-6" />} title="Arquivo no meu aparelho"
          text="Você tem o vídeo (MP4 ou WebM) no computador ou celular. Ele toca aqui dentro do Lumi." />
        <ModeCard active={mode === "companion"} onClick={() => setMode("companion")} icon={<Tv className="h-6 w-6" />} title="Assistir no streaming"
          text="Você assiste na Netflix, Prime ou TV. O Lumi fica aberto do lado mostrando a legenda no mesmo tempo." />
      </div>

      <div className="space-y-3 rounded-2xl border border-line bg-surface p-5">
        {mode === "file" && (
          <FilePick label="1. O vídeo" hint="MP4 ou WebM. MKV pode não funcionar em todos os navegadores." accept="video/*,.mkv" fileName={video?.name}
            onPick={(f) => setVideo(f ?? null)} />
        )}
        <FilePick label={mode === "file" ? "2. Legenda em inglês" : "1. Legenda em inglês"} hint=".srt ou .vtt do mesmo filme" accept=".srt,.vtt,text/vtt" fileName={en ? `${en.name} · ${en.cues.length} falas` : undefined}
          onPick={(f) => pickSub(f, setEn)} />
        <FilePick label={mode === "file" ? "3. Legenda em português (opcional)" : "2. Legenda em português (opcional)"} hint="Mostra a tradução da fala embaixo, se você quiser" accept=".srt,.vtt,text/vtt" fileName={pt ? `${pt.name} · ${pt.cues.length} falas` : undefined}
          onPick={(f) => pickSub(f, setPt)} />
        <Button size="lg" className="w-full" disabled={!ready} onClick={start}><Play className="h-5 w-5" /> Começar a estudar</Button>
      </div>

      <p className="flex items-start gap-2 text-sm text-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
        Seus arquivos não saem do seu aparelho: nada é enviado para o Lumi. Use só filmes que você tem o direito de assistir (comprados, gravados por você ou da sua assinatura de streaming).
      </p>
    </div>
  );
}

function ModeCard({ active, onClick, icon, title, text }: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; text: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn("rounded-2xl border p-4 text-left transition", active ? "border-primary bg-primary-soft shadow-[3px_3px_0_var(--color-primary)]" : "border-line bg-surface hover:border-line-strong")}>
      <span className={cn("grid h-10 w-10 place-items-center rounded-xl", active ? "bg-primary text-white" : "bg-surface-2 text-muted")}>{icon}</span>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </button>
  );
}

function FilePick({ label, hint, accept, fileName, onPick }: { label: string; hint: string; accept: string; fileName?: string; onPick: (f: File | undefined) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong p-3 transition hover:bg-surface-2">
      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg", fileName ? "bg-success/15 text-success" : "bg-surface-2 text-muted")}><Upload className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block truncate text-xs text-muted">{fileName ?? hint}</span>
      </span>
      <span className="text-xs font-semibold text-primary">{fileName ? "Trocar" : "Escolher"}</span>
      <input type="file" accept={accept} className="sr-only" onChange={(e) => onPick(e.target.files?.[0])} />
    </label>
  );
}

// ---------------------------------------------------------------- Estudo
const QUIZ_OPTIONS = [{ v: 5, l: "5 min" }, { v: 10, l: "10 min" }, { v: 0, l: "Sem pausas" }];

function Study({ setup, onExit }: { setup: Setup; onExit: () => void }) {
  const companion = setup.mode === "companion";
  const videoRef = useRef<HTMLVideoElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Relógio do modo streaming (o vídeo usa o próprio currentTime)
  const clock = useRef({ base: 0, startedAt: 0, running: false });
  const readTime = useCallback(() => {
    if (!companion) return videoRef.current?.currentTime ?? 0;
    const c = clock.current;
    return c.running ? c.base + (performance.now() - c.startedAt) / 1000 : c.base;
  }, [companion]);

  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [offset, setOffset] = useState(0); // + = legenda adiantada
  const [subMode, setSubMode] = useState<SubMode>(setup.pt.length ? "both" : "en");
  const [quizEvery, setQuizEvery] = useState(10);
  const [quiz, setQuiz] = useState<ClozeQuestion[] | null>(null);
  const [lookup, setLookup] = useState<{ word: string; line: string; linePt: string | null } | null>(null);
  const [fs, setFs] = useState(false);
  const [clockInput, setClockInput] = useState("");

  const offsetRef = useRef(offset);
  useEffect(() => { offsetRef.current = offset; }, [offset]);
  const played = useRef(0);
  const lastQuiz = useRef({ played: 0, subTime: 0 });
  const lastTick = useRef<number | null>(null);

  const subTime = time + offset;
  const enIdx = activeCueIndex(setup.en, subTime);
  const enCue = enIdx >= 0 ? setup.en[enIdx] : null;
  const ptIdx = activeCueIndex(setup.pt, subTime);
  const ptCue = ptIdx >= 0 ? setup.pt[ptIdx] : null;
  // Última fala que já passou (para "Repetir fala" entre uma fala e outra)
  const lastIdx = useMemo(() => {
    if (enIdx >= 0) return enIdx;
    let lo = 0, hi = setup.en.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (setup.en[mid].s <= subTime) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }, [enIdx, setup.en, subTime]);

  const pause = useCallback(() => {
    if (companion) {
      const c = clock.current;
      if (c.running) { c.base = readTime(); c.running = false; }
      setPlaying(false);
    } else videoRef.current?.pause();
  }, [companion, readTime]);
  const play = useCallback(() => {
    if (quiz) return;
    if (companion) {
      const c = clock.current;
      if (!c.running) { c.startedAt = performance.now(); c.running = true; }
      setPlaying(true);
    } else void videoRef.current?.play().catch(() => {});
  }, [companion, quiz]);
  const seekTo = useCallback((t: number) => {
    const target = Math.max(0, t);
    if (companion) {
      const c = clock.current;
      c.base = target;
      c.startedAt = performance.now();
    } else if (videoRef.current) videoRef.current.currentTime = target;
    lastTick.current = null;
    setTime(target);
  }, [companion]);

  // Relógio: 4x por segundo, conta o tempo reproduzido e dispara as pausas com perguntas
  useEffect(() => {
    const id = setInterval(() => {
      const t = readTime();
      setTime((prev) => (Math.abs(prev - t) < 0.1 ? prev : t));
      const running = companion ? clock.current.running : Boolean(videoRef.current && !videoRef.current.paused && !videoRef.current.ended);
      if (!running) { lastTick.current = null; return; }
      if (lastTick.current !== null) {
        const dt = t - lastTick.current;
        if (dt > 0 && dt < 1.5) played.current += dt;
      }
      lastTick.current = t;
      if (quizEvery > 0 && played.current - lastQuiz.current.played >= quizEvery * 60) {
        const st = t + offsetRef.current;
        const qs = buildClozeQuiz(setup.en, lastQuiz.current.subTime, st, 3, Math.round(st));
        lastQuiz.current = { played: played.current, subTime: st };
        if (qs.length) { pause(); setLookup(null); setQuiz(qs); }
      }
    }, 250);
    return () => clearInterval(id);
  }, [readTime, companion, quizEvery, setup.en, pause]);
  // Transcrição acompanha a fala atual
  useEffect(() => {
    if (lastIdx < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-cue="${lastIdx}"]`);
    const list = listRef.current;
    if (el && list) list.scrollTo({ top: el.offsetTop - list.clientHeight / 3, behavior: "smooth" });
  }, [lastIdx]);

  const repeatLine = useCallback(() => {
    const cue = setup.en[lastIdx];
    if (!cue) return;
    seekTo(cue.s - offset - 0.2);
    play();
  }, [lastIdx, setup.en, offset, seekTo, play]);

  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || quiz || lookup) return;
      if (e.key === " " || e.key === "k") { e.preventDefault(); toggle(); }
      else if (e.key === "ArrowLeft") seekTo(readTime() - 5);
      else if (e.key === "ArrowRight") seekTo(readTime() + 5);
      else if (e.key === "r") repeatLine();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, seekTo, readTime, repeatLine, quiz, lookup]);

  useEffect(() => {
    const on = () => setFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  async function toggleFs() {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    else await boxRef.current?.requestFullscreen?.().catch(() => {});
  }

  function openWord(word: string) {
    if (!enCue) return;
    pause();
    setLookup({ word: normalizeWord(word), line: enCue.t.replace(/\n/g, " "), linePt: ptCue ? ptCue.t.replace(/\n/g, " ") : null });
  }

  function syncClock(e: React.FormEvent) {
    e.preventDefault();
    const t = parseClockInput(clockInput);
    if (t === null) return;
    seekTo(t);
    setClockInput("");
  }

  const captions = subMode !== "off" && (
    <div className="flex flex-col items-center gap-1 text-center">
      {(subMode === "en" || subMode === "both") && enCue && (
        <p className="max-w-4xl rounded-lg bg-black/75 px-3 py-1.5 font-semibold leading-snug text-white [text-shadow:0_1px_2px_#000] md:text-2xl" lang="en">
          {enCue.t.split("\n").map((line, li) => (
            <span key={li} className="block">
              {tokenize(line).map((tok, i) => tok.word ? (
                <button key={i} type="button" className="cue-word" data-glossary onClick={(e) => { e.stopPropagation(); openWord(tok.text); }} aria-label={`Ver a palavra ${tok.text}`}>{tok.text}</button>
              ) : <span key={i}>{tok.text}</span>)}
            </span>
          ))}
        </p>
      )}
      {(subMode === "pt" || subMode === "both") && ptCue && (
        <p className="max-w-4xl rounded-lg bg-black/60 px-3 py-1 text-sm text-white/90 md:text-lg" lang="pt-BR">{ptCue.t}</p>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onExit} className="inline-flex min-w-0 items-center gap-2 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4 shrink-0" /> <span className="truncate">Trocar filme · {setup.videoName}</span>
        </button>
        <span className="hidden shrink-0 text-xs text-subtle sm:block">Atalhos: espaço = play/pausa · ← → = 5 s · R = repetir fala</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-3">
          <div ref={boxRef} className={cn("relative overflow-hidden bg-black", fs ? "flex h-full flex-col justify-center" : "rounded-2xl border border-line", !companion && !fs && "aspect-video")}>
            {companion ? (
              <div className={cn("flex flex-col items-center justify-center gap-5 p-6 text-white", fs ? "flex-1" : "min-h-72")}>
                <p className="flex items-center gap-2 text-sm text-white/60"><Clock className="h-4 w-4" /> Tempo do filme</p>
                <p className="font-mono text-5xl tabular-nums md:text-6xl">{formatClock(time)}</p>
                <div className="flex items-center gap-2">
                  <RoundBtn label="Voltar 5 segundos" onClick={() => seekTo(readTime() - 5)}><RotateCcw className="h-5 w-5" /></RoundBtn>
                  <button type="button" onClick={toggle} aria-label={playing ? "Pausar" : "Iniciar"} className="grid h-16 w-16 place-items-center rounded-full bg-primary shadow-[var(--shadow-glow)] transition hover:scale-105">
                    {playing ? <Pause className="h-7 w-7 fill-white" /> : <Play className="ml-1 h-7 w-7 fill-white" />}
                  </button>
                  <RoundBtn label="Avançar 5 segundos" onClick={() => seekTo(readTime() + 5)}><RotateCw className="h-5 w-5" /></RoundBtn>
                </div>
                <div className="min-h-20 w-full">{captions}</div>
              </div>
            ) : (
              <>
                <video ref={videoRef} src={setup.videoUrl ?? undefined} className="h-full w-full" controls controlsList="nofullscreen nodownload" disablePictureInPicture playsInline
                  onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onSeeked={() => { lastTick.current = null; }} />
                <div className="pointer-events-none absolute inset-x-0 bottom-16 z-[5] px-4 [&_button]:pointer-events-auto [&_p]:pointer-events-auto">{captions}</div>
              </>
            )}
            <button type="button" onClick={() => void toggleFs()} aria-label={fs ? "Sair da tela cheia" : "Tela cheia com legendas"} title={fs ? "Sair da tela cheia" : "Tela cheia com legendas"}
              className="absolute right-3 top-3 z-[6] grid h-9 w-9 place-items-center rounded-lg bg-black/50 text-white hover:bg-black/70">
              {fs ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>

            {lookup && (
              <div className="fixed inset-0 z-[60] flex items-end justify-center overflow-y-auto bg-black/60 p-3 md:items-center" onClick={(e) => { if (e.target === e.currentTarget) setLookup(null); }}>
                <WordPanel key={lookup.word + lookup.line} word={lookup.word} line={lookup.line} linePt={lookup.linePt} onClose={() => setLookup(null)} />
              </div>
            )}
            {quiz && (
              <div className="fixed inset-0 z-[60] flex overflow-y-auto bg-black/85 p-3 md:p-4">
                <div className="m-auto w-full max-w-xl"><ClozeQuiz questions={quiz} companion={companion} onDone={() => setQuiz(null)} /></div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-3 text-sm">
            <Button size="sm" variant="secondary" onClick={repeatLine} disabled={lastIdx < 0}><Repeat className="h-4 w-4" /> Repetir fala</Button>
            <div className="flex items-center gap-1" title="Se a legenda aparece antes ou depois da fala, ajuste aqui">
              <span className="text-xs text-muted">Sincronia</span>
              <Button size="sm" variant="ghost" onClick={() => setOffset((o) => +(o - 0.5).toFixed(1))} aria-label="Legenda mais tarde">−0,5s</Button>
              <span className="w-12 text-center text-xs tabular-nums">{offset > 0 ? "+" : ""}{offset.toFixed(1).replace(".", ",")}s</span>
              <Button size="sm" variant="ghost" onClick={() => setOffset((o) => +(o + 0.5).toFixed(1))} aria-label="Legenda mais cedo">+0,5s</Button>
            </div>
            <select value={subMode} onChange={(e) => setSubMode(e.target.value as SubMode)} aria-label="Legendas" className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm">
              <option value="en">Inglês</option>
              <option value="both" disabled={!setup.pt.length}>Inglês + Português</option>
              <option value="pt" disabled={!setup.pt.length}>Português</option>
              <option value="off">Sem legenda</option>
            </select>
            <select value={quizEvery} onChange={(e) => setQuizEvery(Number(e.target.value))} aria-label="Pausas com perguntas" className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm">
              {QUIZ_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.v ? `Perguntas a cada ${o.l}` : o.l}</option>)}
            </select>
          </div>

          {companion && (
            <form onSubmit={syncClock} className="space-y-2 rounded-2xl border border-line bg-surface p-4 text-sm">
              <p className="font-semibold">Como sincronizar com o streaming</p>
              <p className="text-muted">Pause o filme no streaming, digite aqui o tempo que aparece na barra dele e aperte play nos dois ao mesmo tempo. Se a legenda ficar adiantada ou atrasada, use a Sincronia acima.</p>
              <div className="flex gap-2">
                <Input value={clockInput} onChange={(e) => setClockInput(e.target.value)} placeholder="ex.: 12:34 ou 1:05:20" inputMode="numeric" className="h-9 max-w-48" />
                <Button size="sm" type="submit" disabled={parseClockInput(clockInput) === null}>Acertar relógio</Button>
              </div>
            </form>
          )}
        </div>

        <aside className="rounded-2xl border border-line bg-surface">
          <p className="border-b border-line px-4 py-2.5 text-sm font-semibold">Falas do filme <span className="font-normal text-subtle">· clique para ir</span></p>
          <div ref={listRef} className="relative max-h-[28rem] overflow-y-auto p-2 lg:max-h-[calc(100dvh-14rem)]">
            {setup.en.map((c, i) => (
              <button key={i} type="button" data-cue={i} onClick={() => seekTo(c.s - offset)} lang="en"
                className={cn("flex w-full gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-surface-2", i === enIdx ? "bg-marker/60 font-semibold text-night" : i < lastIdx ? "text-muted" : "")}>
                <span className="w-12 shrink-0 font-mono text-xs tabular-nums text-subtle">{formatClock(c.s)}</span>
                <span>{c.t.replace(/\n/g, " ")}</span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

function RoundBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-white/20">{children}</button>;
}
