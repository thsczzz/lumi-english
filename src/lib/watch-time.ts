/**
 * Contabilização de tempo EFETIVAMENTE assistido.
 *
 * Cliente: o WatchTracker recebe amostras do <video> (currentTime, pausado, buscando, taxa)
 * e só acumula a diferença entre amostras consecutivas quando o vídeo está tocando
 * e o salto é compatível com reprodução contínua. Pausa = nada acumula; avanço
 * manual (seek) = começa um novo trecho sem dar crédito ao intervalo pulado.
 *
 * Servidor: creditHeartbeat() confere se o que o cliente diz ter assistido é
 * fisicamente possível no tempo de relógio decorrido desde o último batimento.
 */
import type { Range } from "./vtt";

export const MAX_PLAYBACK_RATE = 2;
/** Tolerância de relógio (rede, throttling de aba) em segundos. */
export const CLOCK_SLACK_SECONDS = 4;

export function mergeRanges(ranges: Range[], gap = 0.75): Range[] {
  const sorted = ranges
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a)
    .map(([a, b]) => [a, b] as Range)
    .sort((x, y) => x[0] - y[0]);
  const out: Range[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1] + gap) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

export function rangesDuration(ranges: Range[]): number {
  return ranges.reduce((acc, [a, b]) => acc + (b - a), 0);
}

export type Sample = {
  /** posição do vídeo (s) */
  currentTime: number;
  paused: boolean;
  seeking: boolean;
  playbackRate: number;
  /** relógio monotônico (ms), ex.: performance.now() */
  now: number;
};

export class WatchTracker {
  private last: Sample | null = null;
  private pending: Range[] = [];
  private open: Range | null = null;
  /** Segundos de mídia reproduzidos localmente e ainda não confirmados pelo servidor. */
  unsentSeconds = 0;

  sample(s: Sample): number {
    const prev = this.last;
    this.last = s;
    if (!prev || s.paused || s.seeking || prev.paused || prev.seeking) {
      this.closeOpen();
      return 0;
    }
    const mediaDelta = s.currentTime - prev.currentTime;
    const wallDelta = (s.now - prev.now) / 1000;
    const rate = Math.min(Math.max(s.playbackRate, 0.25), MAX_PLAYBACK_RATE);
    // Reprodução contínua: avanço positivo, coerente com o relógio e a velocidade.
    const plausible = mediaDelta > 0 && wallDelta > 0 && mediaDelta <= wallDelta * rate * 1.5 + 0.35 && mediaDelta < 5;
    if (!plausible) {
      this.closeOpen();
      return 0;
    }
    if (this.open && Math.abs(this.open[1] - prev.currentTime) < 0.5) {
      this.open[1] = s.currentTime;
    } else {
      this.closeOpen();
      this.open = [prev.currentTime, s.currentTime];
    }
    this.unsentSeconds += mediaDelta;
    return mediaDelta;
  }

  /** Marca um salto manual: o próximo trecho começa do zero. */
  markSeek() {
    this.closeOpen();
    this.last = null;
  }

  private closeOpen() {
    if (this.open && this.open[1] > this.open[0]) this.pending.push(this.open);
    this.open = null;
  }

  /** Retira os trechos acumulados para envio (não fecha o trecho aberto, apenas copia o fechado até agora). */
  drain(): Range[] {
    const out = [...this.pending];
    if (this.open && this.open[1] > this.open[0]) {
      out.push([this.open[0], this.open[1]]);
      this.open = [this.open[1], this.open[1]];
    }
    this.pending = [];
    this.unsentSeconds = 0;
    return mergeRanges(out);
  }

  /** Devolve trechos que falharam no envio para tentar de novo depois. */
  restore(ranges: Range[]) {
    this.pending.push(...ranges);
    this.unsentSeconds += rangesDuration(ranges);
  }
}

export type HeartbeatInput = {
  ranges: Range[];
  /** segundos de relógio desde o último batimento aceito */
  wallSecondsSinceLast: number;
  videoDuration: number;
};

export type CreditResult = { credited: number; rejected: number; ranges: Range[] };

/**
 * Valida um batimento: limita os trechos à duração do vídeo e o total
 * ao máximo fisicamente possível (relógio × velocidade máxima + folga).
 */
export function creditHeartbeat(input: HeartbeatInput): CreditResult {
  const dur = input.videoDuration > 0 ? input.videoDuration : Number.POSITIVE_INFINITY;
  const clamped = mergeRanges(
    input.ranges.map(([a, b]) => [Math.max(0, Math.min(a, dur)), Math.max(0, Math.min(b, dur))] as Range),
  );
  const claimed = rangesDuration(clamped);
  const maxPossible = Math.max(0, input.wallSecondsSinceLast) * MAX_PLAYBACK_RATE + CLOCK_SLACK_SECONDS;
  if (claimed <= maxPossible) return { credited: round2(claimed), rejected: 0, ranges: clamped };
  // Corta do fim para caber no máximo possível
  let budget = maxPossible;
  const kept: Range[] = [];
  for (const [a, b] of clamped) {
    if (budget <= 0) break;
    const len = Math.min(b - a, budget);
    kept.push([a, a + len]);
    budget -= len;
  }
  return { credited: round2(maxPossible), rejected: round2(claimed - maxPossible), ranges: kept };
}

export type CheckpointState = { creditedSinceCheckpoint: number; segmentRanges: Range[] };

/**
 * Aplica crédito ao progresso. Se atingir o intervalo, fecha um checkpoint:
 * o trecho atual vira a atividade e o excedente segue para o próximo.
 */
export function applyCredit(
  state: CheckpointState,
  credit: CreditResult,
  intervalSeconds: number,
): { state: CheckpointState; checkpoint: { ranges: Range[] } | null } {
  const credited = state.creditedSinceCheckpoint + credit.credited;
  const ranges = mergeRanges([...state.segmentRanges, ...credit.ranges]);
  if (credited + 0.01 >= intervalSeconds) {
    return {
      state: { creditedSinceCheckpoint: round2(Math.max(0, credited - intervalSeconds)), segmentRanges: [] },
      checkpoint: { ranges },
    };
  }
  return { state: { creditedSinceCheckpoint: round2(credited), segmentRanges: ranges }, checkpoint: null };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
