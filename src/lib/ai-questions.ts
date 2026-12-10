/**
 * Partes "puras" da geração de perguntas com IA (sem rede, fáceis de testar):
 * divide a legenda em trechos, monta a transcrição com tempos e limpa o que a IA devolve.
 */
import { formatClock, type Cue } from "./vtt";

export type Window = { start: number; end: number; cues: Cue[]; target: number };

/** Quantas perguntas pedir por pausa (o player mostra no máximo `maxPerPause`). */
export function questionsPerPause(maxPerPause: number) {
  return Math.max(1, Math.min(3, maxPerPause));
}

/**
 * Divide o vídeo em trechos de até `pausesPerWindow` pausas (ex.: 2 × 10 min = 20 min),
 * para cada chamada à IA ser curta e caber no tempo limite da Vercel.
 * Trechos sem fala são ignorados.
 */
export function splitWindows(cues: Cue[], intervalSeconds: number, maxPerPause: number, pausesPerWindow = 2): Window[] {
  if (!cues.length) return [];
  const interval = Math.max(30, intervalSeconds);
  const size = interval * pausesPerWindow;
  const lastEnd = Math.max(...cues.map((c) => c.e));
  const perPause = questionsPerPause(maxPerPause);
  const out: Window[] = [];
  for (let start = 0; start < lastEnd; start += size) {
    const end = start + size;
    const inWin = cues.filter((c) => c.s >= start && c.s < end);
    if (!inWin.length) continue;
    const pauses = Math.max(1, Math.ceil((Math.min(end, lastEnd) - start) / interval));
    const words = inWin.reduce((n, c) => n + c.t.split(/\s+/).filter(Boolean).length, 0);
    // pouca fala → menos perguntas (evita inventar)
    const target = Math.max(1, Math.min(pauses * perPause, Math.ceil(words / 25)));
    out.push({ start, end, cues: inWin, target });
  }
  return out;
}

/** Transcrição no formato "[1:23-1:25] texto", uma fala por linha. */
export function transcriptFor(cues: Cue[]): string {
  return cues.map((c) => `[${formatClock(c.s)}-${formatClock(c.e)}] ${c.t.replace(/\s*\n\s*/g, " ")}`).join("\n");
}

/** Normaliza o momento da pergunta: dentro do vídeo e logo depois da fala citada. */
export function snapTime(time: number, cues: Cue[], windowStart: number, windowEnd: number): number {
  let t = Number.isFinite(time) ? time : windowStart;
  t = Math.min(Math.max(t, windowStart), windowEnd);
  // Se o momento cai no meio de uma fala, joga para o fim dela (o aluno precisa ter ouvido tudo).
  const inside = cues.find((c) => t >= c.s && t < c.e);
  if (inside) t = inside.e;
  return Math.round(t * 100) / 100;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Remove perguntas repetidas (mesmo enunciado) entre si e em relação às já cadastradas. */
export function dedupePrompts<T extends { prompt: string }>(list: T[], existing: string[]): T[] {
  const seen = new Set(existing.map(norm));
  return list.filter((q) => {
    const k = norm(q.prompt);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
