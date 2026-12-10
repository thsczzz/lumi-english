"use client";
/**
 * Player incorporado (YouTube / Vimeo) com a mesma "cara" de um <video> para o resto do player do Lumi.
 *
 * O vídeo é exibido pelo player oficial da plataforma, com os controles dela. Regras do YouTube
 * (Required Minimum Functionality): nada do Lumi pode ficar POR CIMA do player. Por isso legendas,
 * glossário e perguntas aparecem embaixo do player, nunca sobrepostos.
 */
import { useEffect, useRef } from "react";
import type { VideoSource } from "@/lib/video-source";

/** Subconjunto do HTMLVideoElement que o player usa. Um <video> já satisfaz este tipo. */
export type MediaHandle = {
  currentTime: number;
  readonly duration: number;
  readonly paused: boolean;
  readonly ended: boolean;
  readonly seeking: boolean;
  playbackRate: number;
  volume: number;
  muted: boolean;
  play(): Promise<void>;
  pause(): void;
};

export type MediaEvents = {
  onLoaded: (duration: number) => void;
  onTime: (t: number) => void;
  onPlay: () => void;
  onPause: () => void;
  onWaiting: () => void;
  onPlaying: () => void;
  onEnded: () => void;
  onError: (message: string) => void;
};

// ---------------- Carregamento das bibliotecas oficiais ----------------

type YTPlayer = {
  playVideo(): void; pauseVideo(): void; seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number; getDuration(): number; getPlayerState(): number;
  getPlaybackRate(): number; setPlaybackRate(r: number): void;
  getVolume(): number; setVolume(v: number): void; isMuted(): boolean; mute(): void; unMute(): void;
  destroy(): void;
};
type YTNamespace = { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer };
type VimeoPlayer = {
  play(): Promise<void>; pause(): Promise<void>; setCurrentTime(s: number): Promise<number>;
  getDuration(): Promise<number>; setPlaybackRate(r: number): Promise<number>; setVolume(v: number): Promise<number>;
  setMuted?(m: boolean): Promise<boolean>;
  on(ev: string, cb: (data: { seconds?: number; duration?: number; message?: string; name?: string }) => void): void;
  ready(): Promise<void>; destroy(): Promise<void>;
};
type VimeoNamespace = { Player: new (el: HTMLElement, opts: Record<string, unknown>) => VimeoPlayer };

declare global {
  interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void; Vimeo?: VimeoNamespace }
}

const scripts = new Map<string, Promise<void>>();
function loadScript(src: string, ready?: (resolve: () => void) => void) {
  let p = scripts.get(src);
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onerror = () => { scripts.delete(src); reject(new Error("script")); };
      if (ready) ready(resolve);
      else s.onload = () => resolve();
      document.head.appendChild(s);
    });
    scripts.set(src, p);
  }
  return p;
}
function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve();
  return loadScript("https://www.youtube.com/iframe_api", (resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
  });
}
function loadVimeo() {
  if (window.Vimeo?.Player) return Promise.resolve();
  return loadScript("https://player.vimeo.com/api/player.js");
}

// Estados do YouTube
const YT_ENDED = 0, YT_PLAYING = 1, YT_BUFFERING = 3;

function youtubeError(code: number) {
  if (code === 101 || code === 150 || code === 153) return "O dono deste vídeo não permite que ele seja exibido fora do YouTube.";
  if (code === 100) return "Este vídeo foi removido ou ficou privado no YouTube.";
  return "O YouTube não conseguiu tocar este vídeo.";
}

// ---------------- Handles ----------------

class YouTubeHandle implements MediaHandle {
  constructor(private p: YTPlayer) {}
  get currentTime() { return this.p.getCurrentTime() || 0; }
  set currentTime(t: number) { this.p.seekTo(t, true); }
  get duration() { return this.p.getDuration() || NaN; }
  get paused() { const s = this.p.getPlayerState(); return s !== YT_PLAYING && s !== YT_BUFFERING; }
  get ended() { return this.p.getPlayerState() === YT_ENDED; }
  get seeking() { return false; }
  get playbackRate() { return this.p.getPlaybackRate() || 1; }
  set playbackRate(r: number) { this.p.setPlaybackRate(r); }
  get volume() { return this.p.getVolume() / 100; }
  set volume(v: number) { this.p.setVolume(Math.round(v * 100)); }
  get muted() { return this.p.isMuted(); }
  set muted(m: boolean) { if (m) this.p.mute(); else this.p.unMute(); }
  play() { this.p.playVideo(); return Promise.resolve(); }
  pause() { this.p.pauseVideo(); }
}

/** O SDK do Vimeo é assíncrono: guardamos o estado que chega pelos eventos. */
class VimeoHandle implements MediaHandle {
  t = 0; d = NaN; isPaused = true; isEnded = false; isSeeking = false; rate = 1; vol = 1; mute = false;
  constructor(private p: VimeoPlayer) {}
  get currentTime() { return this.t; }
  set currentTime(t: number) { this.t = t; this.isSeeking = true; void this.p.setCurrentTime(t).catch(() => {}); }
  get duration() { return this.d; }
  get paused() { return this.isPaused; }
  get ended() { return this.isEnded; }
  get seeking() { return this.isSeeking; }
  get playbackRate() { return this.rate; }
  set playbackRate(r: number) { if (r === this.rate) return; this.rate = r; void this.p.setPlaybackRate(r).catch(() => {}); }
  get volume() { return this.vol; }
  set volume(v: number) { if (v === this.vol) return; this.vol = v; void this.p.setVolume(v).catch(() => {}); }
  get muted() { return this.mute; }
  set muted(m: boolean) { if (m === this.mute) return; this.mute = m; void this.p.setMuted?.(m).catch(() => {}); }
  play() { return this.p.play().catch(() => {}); }
  pause() { void this.p.pause().catch(() => {}); }
}

/**
 * Página de outro site num <iframe>: o Lumi não tem como ler o tempo do player de lá. As legendas, o
 * glossário e as pausas seguem um relógio que o aluno liga e pausa junto com o vídeo.
 */
export class ClockHandle implements MediaHandle {
  private base = 0;
  private startedAt: number | null = null;
  playbackRate = 1;
  volume = 1;
  muted = false;
  isEnded = false;
  constructor(private ev: { current: MediaEvents }, public duration: number) {}
  private now() { return performance.now(); }
  get currentTime() {
    const t = this.base + (this.startedAt === null ? 0 : ((this.now() - this.startedAt) / 1000) * this.playbackRate);
    return Number.isFinite(this.duration) ? Math.min(t, this.duration) : t;
  }
  set currentTime(t: number) {
    this.base = Math.max(0, t);
    if (this.startedAt !== null) this.startedAt = this.now();
    this.isEnded = false;
    this.ev.current.onTime(this.base);
  }
  get paused() { return this.startedAt === null; }
  get ended() { return this.isEnded; }
  get seeking() { return false; }
  play() {
    if (this.startedAt === null) { this.startedAt = this.now(); this.isEnded = false; this.ev.current.onPlay(); this.ev.current.onPlaying(); }
    return Promise.resolve();
  }
  pause() {
    if (this.startedAt === null) return;
    this.base = this.currentTime;
    this.startedAt = null;
    this.ev.current.onPause();
  }
  /** Chamado a cada 250 ms enquanto o componente está montado. */
  tick() {
    if (this.startedAt === null) return;
    const t = this.currentTime;
    this.ev.current.onTime(t);
    if (Number.isFinite(this.duration) && this.duration > 0 && t >= this.duration) {
      this.pause();
      this.isEnded = true;
      this.ev.current.onEnded();
    }
  }
}

// ---------------- Componente ----------------

export function EmbedPlayer({ source, start, title, onHandle, events, duration }: {
  source: Exclude<VideoSource, { kind: "file" }>;
  /** Posição inicial (s). Só é lida ao montar. */
  start: number;
  title: string;
  onHandle: (h: MediaHandle | null) => void;
  events: MediaEvents;
  /** Duração cadastrada (s), usada pelo relógio das páginas incorporadas. */
  duration?: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const ev = useRef(events);
  useEffect(() => { ev.current = events; });
  const startRef = useRef(start);
  const onHandleRef = useRef(onHandle);
  const sourceKey = source.kind === "youtube" ? `yt:${source.id}` : source.kind === "vimeo" ? `vm:${source.id}:${source.hash ?? ""}` : `if:${source.url}`;
  const durationRef = useRef(duration);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const setHandle = onHandleRef.current;
    let disposed = false;
    let cleanup = () => {};
    const mount = document.createElement("div");
    mount.className = "h-full w-full";
    host.appendChild(mount);

    if (source.kind === "iframe") {
      const iframe = document.createElement("iframe");
      iframe.src = source.url;
      iframe.title = `Vídeo: ${title}`;
      iframe.className = "h-full w-full border-0";
      iframe.allow = "autoplay; fullscreen; picture-in-picture; encrypted-media";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      mount.appendChild(iframe);
      const h = new ClockHandle(ev, durationRef.current && durationRef.current > 0 ? durationRef.current : NaN);
      if (startRef.current > 1) h.currentTime = startRef.current;
      setHandle(h);
      ev.current.onLoaded(h.duration);
      ev.current.onPause();
      const timer = setInterval(() => h.tick(), 250);
      cleanup = () => { clearInterval(timer); };
    } else if (source.kind === "youtube") {
      loadYouTube().then(() => {
        if (disposed || !window.YT) return;
        let poll: ReturnType<typeof setInterval> | null = null;
        let lastState = -1;
        const player = new window.YT.Player(mount, {
          videoId: source.id,
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          playerVars: {
            // Controles do próprio YouTube. Tela cheia do YouTube desligada para as legendas do Lumi
            // continuarem visíveis (o Lumi tem a própria tela cheia, com as legendas embaixo do vídeo).
            controls: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, cc_load_policy: 0,
            start: Math.max(0, Math.floor(startRef.current)),
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              if (disposed) return;
              const h = new YouTubeHandle(player);
              setHandle(h);
              ev.current.onLoaded(player.getDuration() || NaN);
              poll = setInterval(() => ev.current.onTime(player.getCurrentTime() || 0), 250);
            },
            onStateChange: (e: { data: number }) => {
              const s = e.data;
              if (s === YT_PLAYING) { if (lastState !== YT_PLAYING) { ev.current.onPlay(); ev.current.onPlaying(); } }
              else if (s === YT_BUFFERING) ev.current.onWaiting();
              else if (s === YT_ENDED) { ev.current.onPause(); ev.current.onEnded(); }
              else if (s === 2 && lastState === YT_PLAYING) ev.current.onPause();
              if (s === 1 || s === 2 || s === 5) ev.current.onLoaded(player.getDuration() || NaN);
              lastState = s;
            },
            onError: (e: { data: number }) => ev.current.onError(youtubeError(e.data)),
          },
        });
        const iframeTitle = () => host.querySelector("iframe")?.setAttribute("title", `Vídeo: ${title}`);
        setTimeout(iframeTitle, 0);
        cleanup = () => { if (poll) clearInterval(poll); try { player.destroy(); } catch { /* já destruído */ } };
      }).catch(() => ev.current.onError("Não foi possível carregar o player do YouTube. Verifique sua conexão ou bloqueadores de anúncio."));
    } else {
      loadVimeo().then(() => {
        if (disposed || !window.Vimeo) return;
        const url = `https://player.vimeo.com/video/${source.id}${source.hash ? `?h=${source.hash}` : ""}`;
        const player = new window.Vimeo.Player(mount, { url, responsive: false, width: 640, playsinline: true, dnt: true, title: false, byline: false, portrait: false });
        const h = new VimeoHandle(player);
        player.on("loaded", () => {
          void player.getDuration().then((d) => { h.d = d; ev.current.onLoaded(d); });
          if (startRef.current > 1) { h.currentTime = startRef.current; }
        });
        player.on("timeupdate", (d) => { h.t = d.seconds ?? h.t; h.isSeeking = false; ev.current.onTime(h.t); });
        player.on("play", () => { h.isPaused = false; h.isEnded = false; ev.current.onPlay(); });
        player.on("playing", () => ev.current.onPlaying());
        player.on("pause", () => { h.isPaused = true; ev.current.onPause(); });
        player.on("ended", () => { h.isPaused = true; h.isEnded = true; ev.current.onEnded(); });
        player.on("bufferstart", () => ev.current.onWaiting());
        player.on("bufferend", () => ev.current.onPlaying());
        player.on("seeking", () => { h.isSeeking = true; });
        player.on("seeked", (d) => { h.isSeeking = false; if (d.seconds !== undefined) h.t = d.seconds; });
        player.on("playbackratechange", (d) => { h.rate = (d as { playbackRate?: number }).playbackRate ?? h.rate; });
        player.on("error", () => ev.current.onError("O Vimeo não conseguiu tocar este vídeo (ele pode ser privado ou não permitir exibição fora do Vimeo)."));
        player.ready().then(() => {
          if (disposed) return;
          const iframe = host.querySelector("iframe");
          if (iframe) { iframe.style.width = "100%"; iframe.style.height = "100%"; iframe.setAttribute("title", `Vídeo: ${title}`); }
          setHandle(h);
        }).catch(() => ev.current.onError("O Vimeo não conseguiu carregar este vídeo."));
        cleanup = () => { void player.destroy().catch(() => {}); };
      }).catch(() => ev.current.onError("Não foi possível carregar o player do Vimeo. Verifique sua conexão."));
    }

    return () => {
      disposed = true;
      setHandle(null);
      cleanup();
      host.innerHTML = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey]);

  return <div ref={hostRef} className="h-full w-full bg-black" />;
}
