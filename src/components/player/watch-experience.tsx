"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, Maximize, Minimize, Subtitles, Gauge, AlertTriangle, Timer, Check } from "lucide-react";
import { WatchTracker } from "@/lib/watch-time";
import { activeCueIndex, formatClock, type Cue, type Range } from "@/lib/vtt";
import { api, ApiError } from "@/lib/api";
import { GlossaryPanel, type GlossaryEntry } from "./glossary-panel";
import { segmentLine } from "@/lib/glossary";
import { ActivityPanel } from "./activity-panel";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { classifyVideoUrl, explainVideoProblem, isHlsUrl, normalizeVideoUrl } from "@/lib/video-link-check";
import { parseVideoSource, sourcePlatformLabel } from "@/lib/video-source";
import { EmbedPlayer, type MediaEvents, type MediaHandle } from "./embed-player";

type SessionInfo = {
  sessionId: string; intervalSeconds: number; position: number; creditedSinceCheckpoint: number; completed: boolean;
  openActivity: { id: string; status: string; resumePosition: number } | null;
};
type HeartbeatRes = { accepted: boolean; credited: number; creditedSinceCheckpoint: number; intervalSeconds: number; activity: { id: string; status: string; resumePosition: number } | null; completedNow: boolean };
type SubMode = "en" | "pt" | "both" | "off";

export type WatchVideo = {
  id: string; slug: string; title: string; video_url: string; video_url_fallback: string | null; duration_seconds: number;
  cover_url: string | null; subtitleLanguages: string[]; license: string; source_name: string;
  glossary: GlossaryEntry[];
  /** Perguntas cadastradas (sem perguntas o vídeo nunca pausa). */
  questionCount: number;
  /** Episódio de série: volta para a lista de episódios. */
  back?: { href: string; label: string };
};

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];
const HEARTBEAT_MS = 10_000;

/** Fontes que a tag <video> consegue tentar, na ordem: principal e alternativa (links de páginas ficam de fora). */
function playableSources(video: WatchVideo) {
  return [video.video_url, video.video_url_fallback]
    .filter((u): u is string => Boolean(u))
    .map(normalizeVideoUrl)
    .filter((u) => classifyVideoUrl(u) === "file");
}

export function WatchExperience({ video, startFromBeginning, defaultSubtitles, isAdmin = false }: { video: WatchVideo; startFromBeginning: boolean; defaultSubtitles: SubMode; isAdmin?: boolean }) {
  const toast = useToast();
  const containerRef = useRef<HTMLDivElement>(null);
  // <video> do Lumi ou player incorporado (YouTube/Vimeo): os dois expõem a mesma interface.
  const videoRef = useRef<MediaHandle | null>(null);
  // O elemento <video> em si (só para arquivos), para checar erro, formato e carregamento.
  const fileRef = useRef<HTMLVideoElement | null>(null);
  const source = useMemo(() => parseVideoSource(video.video_url), [video.video_url]);
  const embed = source.kind === "file" ? null : source;
  const tracker = useRef(new WatchTracker());
  const seq = useRef(0);
  const inflight = useRef<Promise<void> | null>(null);
  const sessionRef = useRef<SessionInfo | null>(null);
  const serverCredit = useRef(0);
  const checkpointLock = useRef(false);

  const [session, setSession] = useState<SessionInfo | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const sources = useMemo(() => playableSources(video), [video]);
  const [srcIndex, setSrcIndex] = useState(0);
  // Arquivo sem nenhuma fonte tocável (ex.: link de uma página), já mostra o erro explicando o motivo.
  const [videoError, setVideoError] = useState(!embed && sources.length === 0);
  const [embedError, setEmbedError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(video.duration_seconds);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [pseudoFs, setPseudoFs] = useState(false);
  const [menu, setMenu] = useState<"speed" | "subs" | null>(null);
  const [subMode, setSubMode] = useState<SubMode>(defaultSubtitles);
  const [cues, setCues] = useState<{ en: Cue[]; pt: Cue[] }>({ en: [], pt: [] });
  const [lookup, setLookup] = useState<{ entry: GlossaryEntry; line: string } | null>(null);
  const glossaryTerms = useMemo(() => video.glossary.map((g) => g.term), [video.glossary]);
  const [activityId, setActivityId] = useState<string | null>(null);
  const [credit, setCredit] = useState(0); // segundos efetivos desde a última pausa (estimativa local)
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activityIdRef = useRef<string | null>(null);
  useEffect(() => { activityIdRef.current = activityId; }, [activityId]);

  // ---------- Sessão de visualização ----------
  useEffect(() => {
    let alive = true;
    api<SessionInfo>("/api/watch/session", { json: { videoId: video.id } })
      .then((s) => {
        if (!alive) return;
        sessionRef.current = s;
        serverCredit.current = s.creditedSinceCheckpoint;
        setCredit(s.creditedSinceCheckpoint);
        setSession(s);
        if (s.openActivity) setActivityId(s.openActivity.id);
      })
      .catch((e: ApiError) => alive && setSessionError(e.message));
    return () => { alive = false; };
  }, [video.id]);

  // ---------- Legendas ----------
  useEffect(() => {
    for (const lang of ["en", "pt"] as const) {
      if (!video.subtitleLanguages.includes(lang)) continue;
      api<{ cues: Cue[] }>(`/api/videos/${video.id}/subtitles?lang=${lang}`).then((r) => setCues((c) => ({ ...c, [lang]: r.cues }))).catch(() => {});
    }
  }, [video.id, video.subtitleLanguages]);

  // ---------- Fonte do vídeo (arquivo, HLS ou upload) ----------
  const currentSrc = sources[srcIndex];
  const hls = Boolean(currentSrc && isHlsUrl(currentSrc));
  // Navegador que não toca WebM (ex.: Safari antigo) começa direto pela alternativa.
  useEffect(() => {
    const v = fileRef.current;
    if (!v || sources.length < 2) return;
    if (/\.webm($|\?)/i.test(sources[0]) && !v.canPlayType("video/webm")) setSrcIndex(1);
  }, [sources]);
  const onVideoError = useCallback(() => {
    if (srcIndex < sources.length - 1) { setSrcIndex((i) => i + 1); setBuffering(true); return; }
    setVideoError(true);
  }, [srcIndex, sources.length]);
  // Transmissão HLS (.m3u8): Safari toca sozinho; nos outros navegadores usa a biblioteca hls.js.
  useEffect(() => {
    const v = fileRef.current;
    if (!v || !hls || !currentSrc) return;
    if (v.canPlayType("application/vnd.apple.mpegurl")) { v.src = currentSrc; return; }
    let destroyed = false;
    let instance: { destroy(): void } | null = null;
    void import("hls.js").then(({ default: Hls }) => {
      if (destroyed) return;
      if (!Hls.isSupported()) { onVideoError(); return; }
      const h = new Hls();
      instance = h;
      h.on(Hls.Events.ERROR, (_e, data) => { if (data.fatal) onVideoError(); });
      h.loadSource(currentSrc);
      h.attachMedia(v);
    }).catch(() => onVideoError());
    return () => { destroyed = true; instance?.destroy(); };
  }, [hls, currentSrc, onVideoError]);
  // O erro pode acontecer antes de o React assumir a página (o HTML já chega com o src); confere ao montar e ao trocar de fonte.
  useEffect(() => { if (fileRef.current?.error) onVideoError(); }, [onVideoError]);
  // Link que não responde nunca dispara erro: depois de 30 s sem carregar nada, avisa.
  useEffect(() => {
    if (embed || videoError) return;
    const t = setTimeout(() => {
      const v = fileRef.current;
      if (v && v.readyState === 0) onVideoError();
    }, 30_000);
    return () => clearTimeout(t);
  }, [embed, srcIndex, videoError, onVideoError]);

  // Posição inicial
  const positioned = useRef(false);
  const startTarget = useCallback((s: SessionInfo, duration: number) => {
    const target = s.openActivity ? s.openActivity.resumePosition : startFromBeginning ? 0 : s.completed ? 0 : s.position;
    return target > 1 && target < duration - 3 ? target : 0;
  }, [startFromBeginning]);
  const applyStart = useCallback(() => {
    const v = videoRef.current;
    const s = sessionRef.current;
    if (!v || !s || positioned.current) return;
    // Player incorporado já nasce na posição certa (parâmetro "start"), sem dar play sozinho.
    if (!embed && !Number.isFinite(v.duration)) return;
    positioned.current = true;
    const target = embed ? 0 : startTarget(s, v.duration);
    if (target) v.currentTime = target;
    tracker.current.markSeek();
  }, [embed, startTarget]);
  useEffect(() => { if (session) applyStart(); }, [session, applyStart]);

  // ---------- Batimentos ----------
  const sendHeartbeat = useCallback(async (opts: { ended?: boolean } = {}) => {
    const s = sessionRef.current;
    const v = videoRef.current;
    if (!s || !v) return;
    if (inflight.current) await inflight.current;
    const ranges = tracker.current.drain();
    seq.current += 1;
    const body = { sessionId: s.sessionId, seq: seq.current, ranges, position: v.currentTime, ended: opts.ended };
    const p = (async () => {
      try {
        const r = await api<HeartbeatRes>("/api/watch/heartbeat", { json: body });
        serverCredit.current = r.creditedSinceCheckpoint;
        setCredit(r.creditedSinceCheckpoint + tracker.current.unsentSeconds);
        if (r.activity && ["pending", "generating", "ready", "failed"].includes(r.activity.status)) {
          videoRef.current?.pause();
          setActivityId(r.activity.id);
        }
        if (r.completedNow) toast({ kind: "success", title: "Conteúdo concluído! +50 XP" });
      } catch (e) {
        const err = e as ApiError;
        if (err.code === "session_ended") {
          setSessionError("Este vídeo foi aberto em outra aba ou aparelho. Recarregue a página para continuar aqui.");
          videoRef.current?.pause();
        } else {
          tracker.current.restore(ranges); // tenta de novo no próximo batimento
        }
      } finally {
        checkpointLock.current = false;
      }
    })();
    inflight.current = p;
    await p;
    inflight.current = null;
  }, [toast]);

  // Amostragem do player (4x por segundo) + verificação do intervalo
  useEffect(() => {
    const id = setInterval(() => {
      const v = videoRef.current;
      const s = sessionRef.current;
      if (!v || !s) return;
      tracker.current.sample({ currentTime: v.currentTime, paused: v.paused || v.ended, seeking: v.seeking, playbackRate: v.playbackRate, now: performance.now() });
      const local = serverCredit.current + tracker.current.unsentSeconds;
      // Só re-renderiza quando muda o segundo exibido (antes eram 4 renders por segundo).
      setCredit((prev) => (Math.floor(prev) === Math.floor(local) ? prev : local));
      // Atingiu o intervalo: pausa na hora e confirma com o servidor
      if (local >= s.intervalSeconds && !checkpointLock.current && !v.paused) {
        checkpointLock.current = true;
        v.pause();
        void sendHeartbeat().then(() => {
          // Servidor não confirmou (ex.: trecho rejeitado): segue o vídeo
          if (!activityIdRef.current && videoRef.current?.paused) void videoRef.current.play().catch(() => {});
        });
      }
    }, 250);
    const hb = setInterval(() => { if (!videoRef.current?.paused) void sendHeartbeat(); }, HEARTBEAT_MS);
    return () => { clearInterval(id); clearInterval(hb); };
  }, [sendHeartbeat]);

  // Envia o restante ao sair da página
  useEffect(() => {
    const flush = () => {
      const s = sessionRef.current;
      const v = videoRef.current;
      if (!s || !v) return;
      const ranges: Range[] = tracker.current.drain();
      if (!ranges.length) return;
      seq.current += 1;
      navigator.sendBeacon?.("/api/watch/heartbeat", new Blob([JSON.stringify({ sessionId: s.sessionId, seq: seq.current, ranges, position: v.currentTime })], { type: "application/json" }));
    };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVis);
    return () => { window.removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  // ---------- Controles ----------
  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v || activityIdRef.current || !sessionRef.current) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  }, []);
  const seekBy = useCallback((d: number) => {
    const v = videoRef.current;
    if (!v) return;
    tracker.current.markSeek();
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + d));
  }, []);
  const seekTo = (t: number) => {
    const v = videoRef.current;
    if (!v) return;
    tracker.current.markSeek();
    v.currentTime = t;
  };

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) { await document.exitFullscreen().catch(() => {}); return; }
    if (pseudoFs) { setPseudoFs(false); return; }
    if (el.requestFullscreen) await el.requestFullscreen().catch(() => setPseudoFs(true));
    else setPseudoFs(true); // iPhone: tela cheia simulada para manter legendas e exercícios visíveis
  }, [pseudoFs]);
  useEffect(() => {
    const on = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || activityIdRef.current) return;
      if (e.key === " " || e.key === "k") { e.preventDefault(); togglePlay(); }
      else if (e.key === "ArrowLeft") seekBy(-5);
      else if (e.key === "ArrowRight") seekBy(5);
      else if (e.key === "f") void toggleFullscreen();
      else if (e.key === "m") setMuted((m) => !m);
      else if (e.key === "c") setSubMode((m) => (m === "off" ? "en" : "off"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, seekBy, toggleFullscreen]);

  useEffect(() => { if (videoRef.current) { videoRef.current.volume = volume; videoRef.current.muted = muted; } }, [volume, muted]);
  useEffect(() => { if (videoRef.current) videoRef.current.playbackRate = rate; }, [rate]);

  const poke = () => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), 2800);
  };

  const enCue = useMemo(() => { const i = activeCueIndex(cues.en, time); return i >= 0 ? cues.en[i] : null; }, [cues.en, time]);
  const ptCue = useMemo(() => { const i = activeCueIndex(cues.pt, time); return i >= 0 ? cues.pt[i] : null; }, [cues.pt, time]);

  // Eventos do player (os mesmos para <video> e para YouTube/Vimeo)
  const mediaEvents: MediaEvents = {
    onLoaded: (d) => { setDuration(Number.isFinite(d) && d > 0 ? d : video.duration_seconds); applyStart(); },
    onTime: (t) => setTime((prev) => (Math.abs(prev - t) < 0.2 ? prev : t)),
    onPlay: () => {
      // Durante as perguntas o vídeo fica parado, mesmo se o aluno apertar play no player do YouTube/Vimeo.
      if (activityIdRef.current) { videoRef.current?.pause(); return; }
      setPlaying(true); setBuffering(false); if (!embed) poke();
    },
    onPause: () => { setPlaying(false); void sendHeartbeat(); },
    onWaiting: () => setBuffering(true),
    onPlaying: () => setBuffering(false),
    onEnded: () => void sendHeartbeat({ ended: true }),
    onError: (msg) => { setEmbedError(msg); setVideoError(true); },
  };
  const setHandle = useCallback((h: MediaHandle | null) => {
    videoRef.current = h;
    if (h) { h.volume = volume; h.muted = muted; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setFileHandle = useCallback((el: HTMLVideoElement | null) => { fileRef.current = el; setHandle(el); }, [setHandle]);

  // Fala em inglês com as palavras do glossário clicáveis
  const enCueContent = enCue && enCue.t.split("\n").map((line, li) => (
    <span key={li} className="block">
      {segmentLine(line, glossaryTerms).map((seg, i) => {
        const entry = seg.term !== null ? video.glossary[seg.term] : null;
        if (!entry) return <span key={i}>{seg.text}</span>;
        return (
          <button key={i} type="button" className="cue-word" data-glossary data-active={lookup?.entry.id === entry.id || undefined}
            onClick={(e) => { e.stopPropagation(); openWord(entry, enCue.t.replace(/\n/g, " ")); }} aria-label={`Ver significado de ${entry.term}`}>
            {seg.text}
          </button>
        );
      })}
    </span>
  ));

  // YouTube/Vimeo: perguntas e glossário ficam embaixo do vídeo; rola até eles quando aparecem.
  const belowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (embed && (activityId || lookup)) belowRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [embed, activityId, lookup]);

  function openWord(entry: GlossaryEntry, line: string) {
    videoRef.current?.pause();
    setLookup({ entry, line });
  }

  function continueAfterActivity(resume: number) {
    setActivityId(null);
    const v = videoRef.current;
    if (v && Math.abs(v.currentTime - resume) > 2 && resume > 0) { tracker.current.markSeek(); v.currentTime = resume; }
    // Recalcula o crédito atual do servidor e retoma
    void sendHeartbeat().finally(() => { if (!activityIdRef.current) void videoRef.current?.play().catch(() => {}); });
  }

  const interval = session?.intervalSeconds ?? 300;
  const remaining = Math.max(0, interval - credit);
  const showControls = controlsVisible || !playing || menu !== null;
  const fsActive = fullscreen || pseudoFs;
  const problem = explainVideoProblem(sources[srcIndex] ?? video.video_url);
  const hasEnglishSubs = video.subtitleLanguages.includes("en");
  const missing = [!hasEnglishSubs && "legenda em inglês", video.questionCount === 0 && "perguntas", video.glossary.length === 0 && "glossário"].filter(Boolean) as string[];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <Link href={video.back?.href ?? `/catalogo/${video.slug}`} className="inline-flex min-w-0 items-center gap-2 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4 shrink-0" /> <span className="truncate">{video.back?.label ?? video.title}</span>
        </Link>
        {session && video.questionCount > 0 && (
          <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted" title="Tempo efetivo até a próxima pausa com perguntas">
            <Timer className="h-3.5 w-3.5 text-lilac" /> próxima pausa em {formatClock(remaining)}
          </span>
        )}
      </div>

      {embed ? (
        // YouTube/Vimeo: nada do Lumi fica por cima do player (regra do YouTube). Legendas, glossário
        // e perguntas aparecem embaixo do vídeo, dentro do mesmo bloco (que também é a "tela cheia" do Lumi).
        <div ref={containerRef} className={cn("overflow-hidden bg-night", fsActive ? "fixed inset-0 z-[70] flex h-dvh flex-col" : "rounded-2xl border border-line")}>
          <div className={cn("relative w-full shrink bg-black", fsActive ? "min-h-0 flex-1" : "aspect-video")}>
            {sessionError || videoError ? (
              <div className="grid h-full place-items-center p-6 text-center">
                <div className="max-w-sm space-y-3">
                  <AlertTriangle className="mx-auto h-8 w-8 text-warning" />
                  <p className="font-semibold text-white">{sessionError ?? embedError ?? "Não foi possível carregar o vídeo."}</p>
                  <Button variant="secondary" onClick={() => location.reload()}>Recarregar</Button>
                </div>
              </div>
            ) : session ? (
              <EmbedPlayer source={embed} start={startTarget(session, video.duration_seconds || Infinity)} title={video.title} onHandle={setHandle} events={mediaEvents} duration={video.duration_seconds} />
            ) : (
              <div className="grid h-full place-items-center"><Spinner className="h-10 w-10" /></div>
            )}
          </div>

          <div className="shrink-0 border-t border-white/10 px-3 py-3 text-white md:px-5">
            <div className="flex min-h-[4.5rem] flex-col items-center justify-center gap-1 text-center">
              {subMode !== "off" && (subMode === "en" || subMode === "both") && enCue && (
                <p className="max-w-4xl font-semibold leading-snug md:text-xl" lang="en">{enCueContent}</p>
              )}
              {subMode !== "off" && (subMode === "pt" || subMode === "both") && ptCue && (
                <p className="max-w-4xl text-sm text-white/80 md:text-base" lang="pt-BR">{ptCue.t}</p>
              )}
              {subMode === "off" && <p className="text-xs text-white/50">Legendas desativadas</p>}
            </div>
            {embed.kind === "iframe" && (
              <p className="mx-auto mb-1 max-w-2xl text-center text-xs text-white/60">
                Este vídeo vem de outro site, então o Lumi não enxerga o tempo dele. Dê play no vídeo e no relógio do Lumi ao mesmo tempo (botão ▶ abaixo) e ajuste com os botões de 10 s se a legenda adiantar ou atrasar. Nas pausas com perguntas, pause o vídeo também.
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {embed.kind === "iframe" && (
                <CtrlButton label={playing ? "Pausar relógio das legendas" : "Iniciar relógio das legendas"} onClick={togglePlay} active={playing}>{playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}</CtrlButton>
              )}
              <CtrlButton label="Voltar 10 segundos" onClick={() => seekBy(-10)}><RotateCcw className="h-5 w-5" /></CtrlButton>
              <CtrlButton label="Avançar 10 segundos" onClick={() => seekBy(10)}><RotateCw className="h-5 w-5" /></CtrlButton>
              <span className="ml-1 text-xs tabular-nums text-white/70">{formatClock(time)} / {formatClock(duration)}</span>
              <div className="ml-auto flex items-center gap-1">
                <div className="relative">
                  <CtrlButton label="Legendas" onClick={() => setMenu(menu === "subs" ? null : "subs")} active={subMode !== "off"}><Subtitles className="h-5 w-5" /></CtrlButton>
                  {menu === "subs" && (
                    <Menu onClose={() => setMenu(null)}>
                      {([["en", "Inglês"], ["both", "Inglês + Português"], ["pt", "Português"], ["off", "Desativadas"]] as [SubMode, string][]).map(([m, label]) => {
                        const disabled = (m === "en" && !cues.en.length) || (m === "pt" && !cues.pt.length) || (m === "both" && (!cues.en.length || !cues.pt.length));
                        return <MenuItem key={m} active={subMode === m} disabled={disabled} onClick={() => { setSubMode(m); setMenu(null); }}>{label}{disabled ? " (indisponível)" : ""}</MenuItem>;
                      })}
                    </Menu>
                  )}
                </div>
                <CtrlButton label={fsActive ? "Sair da tela cheia (f)" : "Tela cheia com legendas (f)"} onClick={() => void toggleFullscreen()}>{fsActive ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}</CtrlButton>
              </div>
            </div>
          </div>

          <div ref={belowRef} className={cn(fsActive && "max-h-[60%] shrink-0 overflow-y-auto")}>
          {lookup && !activityId && (
            <div className="border-t border-white/10 p-3">
              <div className="mx-auto max-w-md"><GlossaryPanel key={lookup.entry.id} entry={lookup.entry} line={lookup.line} videoId={video.id} onClose={() => setLookup(null)} /></div>
            </div>
          )}
          {activityId && (
            <div className="border-t border-white/10 p-3 md:p-4">
              <div className="mx-auto w-full max-w-2xl"><ActivityPanel activityId={activityId} onContinue={continueAfterActivity} /></div>
            </div>
          )}
          </div>
        </div>
      ) : (
      <div
        ref={containerRef}
        onMouseMove={poke}
        onTouchStart={poke}
        className={cn("group relative overflow-hidden bg-black", fsActive ? "fixed inset-0 z-[70] rounded-none" : "aspect-video w-full rounded-2xl border border-line", pseudoFs && "h-dvh")}
      >
        <video
          ref={setFileHandle}
          className="h-full w-full"
          playsInline
          preload="metadata"
          poster={video.cover_url ?? undefined}
          onClick={togglePlay}
          onLoadedMetadata={(e) => mediaEvents.onLoaded(e.currentTarget.duration)}
          onTimeUpdate={(e) => mediaEvents.onTime(e.currentTarget.currentTime)}
          onPlay={mediaEvents.onPlay}
          onPause={mediaEvents.onPause}
          onWaiting={mediaEvents.onWaiting}
          onPlaying={mediaEvents.onPlaying}
          onCanPlay={() => setBuffering(false)}
          onSeeking={() => tracker.current.markSeek()}
          onEnded={mediaEvents.onEnded}
          onError={onVideoError}
          src={hls ? undefined : currentSrc}
          aria-label={`Vídeo: ${video.title}`}
        />

        {/* Legendas clicáveis */}
        {subMode !== "off" && (
          <div className={cn("pointer-events-none absolute inset-x-0 z-[8] flex flex-col items-center gap-1 px-4 text-center transition-all", showControls ? "bottom-24" : "bottom-8")}>
            {(subMode === "en" || subMode === "both") && enCue && (
              <p className="pointer-events-auto max-w-4xl rounded-lg bg-black/75 px-3 py-1.5 font-semibold leading-snug text-white [text-shadow:0_1px_2px_#000] md:text-2xl" lang="en">
                {enCueContent}
              </p>
            )}
            {(subMode === "pt" || subMode === "both") && ptCue && (
              <p className="max-w-4xl rounded-lg bg-black/60 px-3 py-1 text-sm text-white/90 md:text-lg" lang="pt-BR">{ptCue.t}</p>
            )}
          </div>
        )}

        {/* Estados */}
        {buffering && !videoError && session && !activityId && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center"><Spinner className="h-10 w-10 text-white/80" /></div>
        )}
        {!session && !sessionError && <div className="absolute inset-0 grid place-items-center bg-black/50"><Spinner className="h-10 w-10" /></div>}
        {(sessionError || videoError) && (
          <div className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center">
            <div className="max-w-sm space-y-3">
              <AlertTriangle className="mx-auto h-8 w-8 text-warning" />
              <p className="font-semibold text-white">{sessionError ?? problem.title}</p>
              {!sessionError && videoError && (
                <p className="text-sm text-white/70">{problem.detail}{isAdmin ? "" : " Avise o administrador do site."}</p>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" onClick={() => location.reload()}>Recarregar</Button>
                {isAdmin && videoError && !sessionError && (
                  <Link href={`/admin/videos/${video.id}`} className="inline-flex h-10 items-center rounded-xl bg-white px-4 text-sm font-semibold text-black">Trocar o link no admin</Link>
                )}
              </div>
            </div>
          </div>
        )}
        {!playing && session && !activityId && !lookup && !videoError && !sessionError && !buffering && (
          <button onClick={togglePlay} className="absolute inset-0 grid place-items-center" aria-label="Reproduzir">
            <span className="grid h-20 w-20 place-items-center rounded-full bg-primary/90 shadow-[var(--shadow-glow)] transition hover:scale-105"><Play className="ml-1 h-9 w-9 fill-white" /></span>
          </button>
        )}

        {/* Dicionário */}
        {lookup && !activityId && (
          <div className="fixed inset-0 z-[60] flex items-end justify-center overflow-y-auto bg-black/60 p-3 md:absolute md:z-10 md:items-center md:bg-black/40" onClick={(e) => { if (e.target === e.currentTarget) setLookup(null); }}>
            <GlossaryPanel key={lookup.entry.id} entry={lookup.entry} line={lookup.line} videoId={video.id} onClose={() => setLookup(null)} />
          </div>
        )}

        {/* Exercícios */}
        {activityId && (
          <div className="fixed inset-0 z-[60] flex overflow-y-auto bg-black/85 p-3 md:absolute md:z-20 md:bg-black/80 md:p-4">
            <div className="m-auto w-full max-w-2xl"><ActivityPanel activityId={activityId} onContinue={continueAfterActivity} /></div>
          </div>
        )}

        {/* Controles */}
        <div className={cn("absolute inset-x-0 bottom-0 z-[6] bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 pb-3 pt-10 transition-opacity md:px-5", showControls && !activityId ? "opacity-100" : "pointer-events-none opacity-0")}>
          <input
            type="range" min={0} max={duration || 0} step={0.1} value={time}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Barra de progresso"
            className="h-1.5 w-full cursor-pointer accent-[var(--color-primary)]"
          />
          <div className="mt-2 flex items-center gap-1 text-white sm:gap-2">
            <CtrlButton label={playing ? "Pausar (espaço)" : "Reproduzir (espaço)"} onClick={togglePlay}>{playing ? <Pause className="h-5 w-5 fill-white" /> : <Play className="h-5 w-5 fill-white" />}</CtrlButton>
            <CtrlButton label="Voltar 10 segundos" onClick={() => seekBy(-10)}><RotateCcw className="h-5 w-5" /></CtrlButton>
            <CtrlButton label="Avançar 10 segundos" onClick={() => seekBy(10)}><RotateCw className="h-5 w-5" /></CtrlButton>
            <div className="group/vol flex items-center">
              <CtrlButton label={muted ? "Ativar som" : "Silenciar"} onClick={() => setMuted((m) => !m)}>{muted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</CtrlButton>
              <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => { setVolume(Number(e.target.value)); setMuted(false); }} aria-label="Volume" className="hidden w-20 accent-white sm:block" />
            </div>
            <span className="ml-1 text-xs tabular-nums text-white/80 sm:text-sm">{formatClock(time)} / {formatClock(duration)}</span>
            <div className="ml-auto flex items-center gap-1">
              <div className="relative">
                <CtrlButton label="Legendas" onClick={() => setMenu(menu === "subs" ? null : "subs")} active={subMode !== "off"}><Subtitles className="h-5 w-5" /></CtrlButton>
                {menu === "subs" && (
                  <Menu onClose={() => setMenu(null)}>
                    {([["en", "Inglês"], ["both", "Inglês + Português"], ["pt", "Português"], ["off", "Desativadas"]] as [SubMode, string][]).map(([m, label]) => {
                      const disabled = (m === "en" && !cues.en.length) || (m === "pt" && !cues.pt.length) || (m === "both" && (!cues.en.length || !cues.pt.length));
                      return <MenuItem key={m} active={subMode === m} disabled={disabled} onClick={() => { setSubMode(m); setMenu(null); }}>{label}{disabled ? " (indisponível)" : ""}</MenuItem>;
                    })}
                  </Menu>
                )}
              </div>
              <div className="relative">
                <CtrlButton label="Velocidade" onClick={() => setMenu(menu === "speed" ? null : "speed")}><Gauge className="h-5 w-5" /><span className="ml-0.5 text-xs">{rate}x</span></CtrlButton>
                {menu === "speed" && (
                  <Menu onClose={() => setMenu(null)}>
                    {SPEEDS.map((s) => <MenuItem key={s} active={rate === s} onClick={() => { setRate(s); setMenu(null); }}>{s === 1 ? "Normal" : `${s}x`}</MenuItem>)}
                  </Menu>
                )}
              </div>
              <CtrlButton label={fsActive ? "Sair da tela cheia (f)" : "Tela cheia (f)"} onClick={() => void toggleFullscreen()}>{fsActive ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}</CtrlButton>
            </div>
          </div>
        </div>
      </div>
      )}

      {missing.length > 0 && (
        <div role="status" className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 text-sm sm:flex-row sm:items-center">
          <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
          <p className="flex-1 text-muted">
            {!hasEnglishSubs
              ? "Este vídeo ainda não tem legenda em inglês. Sem ela não aparecem legendas nem palavras clicáveis."
              : video.questionCount === 0
                ? "Este vídeo ainda não tem perguntas cadastradas, então ele não pausa para exercícios."
                : "Este vídeo ainda não tem palavras no glossário, então nenhuma palavra da legenda fica clicável."}
            {isAdmin && ` Falta: ${missing.join(", ")}.`}
          </p>
          {isAdmin && <Link href={`/admin/videos/${video.id}`} className="shrink-0 font-semibold text-ink underline underline-offset-4">Completar no admin</Link>}
        </div>
      )}

      {video.questionCount > 0 && <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 text-sm sm:flex-row sm:items-center">
        <div className="flex-1">
          <div className="mb-1.5 flex justify-between text-xs text-muted"><span>Tempo efetivo até a próxima pausa</span><span>{Math.floor(credit / 60)}:{String(Math.floor(credit % 60)).padStart(2, "0")} / {Math.round(interval / 60)} min</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/8"><div className="h-full rounded-full bg-gradient-to-r from-primary to-lilac transition-[width]" style={{ width: `${Math.min(100, (credit / interval) * 100)}%` }} /></div>
        </div>
        <p className="text-xs text-subtle sm:max-w-xs">Só conta o tempo realmente reproduzido. Pausas e avanços manuais não contam. Palavras sublinhadas na legenda têm explicação: clique para ver o significado.</p>
      </div>}
      <p className="text-xs text-subtle">Fonte: {video.source_name} · Licença: {video.license}{embed && (embed.kind === "iframe" ? ` · Exibido a partir de ${sourcePlatformLabel(embed)}` : ` · Exibido pelo player oficial do ${sourcePlatformLabel(embed)}`)}</p>
    </div>
  );
}

function CtrlButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} className={cn("flex h-10 min-w-10 items-center justify-center rounded-lg px-1.5 transition hover:bg-white/15", active && "text-lilac")}>
      {children}
    </button>
  );
}
function Menu({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return <div role="menu" className="absolute bottom-12 right-0 z-30 min-w-48 overflow-hidden rounded-xl border border-white/15 bg-[#15121f]/97 py-1 text-sm shadow-2xl">{children}</div>;
}
function MenuItem({ children, active, disabled, onClick }: { children: React.ReactNode; active?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button role="menuitemradio" aria-checked={active} disabled={disabled} onClick={onClick} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-white/10 disabled:opacity-40">
      <Check className={cn("h-4 w-4", active ? "opacity-100 text-lilac" : "opacity-0")} />{children}
    </button>
  );
}
