/**
 * Utilitários de legendas: parse de WebVTT/SRT, normalização para WebVTT
 * e extração da transcrição de trechos específicos (com timestamps).
 */
export type Cue = { s: number; e: number; t: string };

const TIME_RE = /(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;

export function parseTimestamp(raw: string): number | null {
  const m = TIME_RE.exec(raw.trim());
  if (!m) return null;
  const h = m[1] ? Number(m[1]) : 0;
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const ms = Number(m[4].padEnd(3, "0"));
  return h * 3600 + min * 60 + sec + ms / 1000;
}

export function formatVttTime(seconds: number): string {
  const total = Math.max(0, seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);
  const ms = Math.round((total - Math.floor(total)) * 1000);
  const pad = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms === 1000 ? 999 : ms, 3)}`;
}

export function formatClock(seconds: number): string {
  const t = Math.max(0, Math.floor(seconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

/** Remove tags de estilo (<i>, <b>, <c.xxx>, {\an8}) e entidades simples. */
export function cleanCueText(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

/** Aceita WebVTT ou SRT (com "-->" ou "->") e devolve cues ordenadas. */
export function parseSubtitles(input: string): Cue[] {
  const text = input.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const blocks = text.split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter((l) => l.trim() !== "");
    const idx = lines.findIndex((l) => /-->|\s->\s/.test(l));
    if (idx === -1) continue;
    const [startRaw, endRaw] = lines[idx].split(/-->|\s->\s/);
    const s = parseTimestamp(startRaw ?? "");
    const e = parseTimestamp((endRaw ?? "").trim().split(/\s+/)[0] ?? "");
    if (s === null || e === null || e <= s) continue;
    const t = cleanCueText(lines.slice(idx + 1).join("\n"));
    if (!t) continue;
    cues.push({ s, e, t });
  }
  cues.sort((a, b) => a.s - b.s);
  return cues;
}

export function toWebVtt(cues: Cue[]): string {
  const body = cues.map((c, i) => `${i + 1}\n${formatVttTime(c.s)} --> ${formatVttTime(c.e)}\n${c.t}`).join("\n\n");
  return `WEBVTT\n\n${body}\n`;
}

export type Range = [number, number];

/** Cues que se sobrepõem a qualquer um dos trechos assistidos. */
export function cuesInRanges(cues: Cue[], ranges: Range[]): Cue[] {
  return cues.filter((c) => ranges.some(([a, b]) => c.e > a && c.s < b));
}

/** Transcrição legível com timestamps, ex.: "[03:11] Are you ready?" */
export function transcriptForRanges(cues: Cue[], ranges: Range[], maxChars = 6000): string {
  const lines = cuesInRanges(cues, ranges).map((c) => `[${formatClock(c.s)}] ${c.t.replace(/\n/g, " ")}`);
  let out = "";
  for (const line of lines) {
    if (out.length + line.length + 1 > maxChars) break;
    out += (out ? "\n" : "") + line;
  }
  return out;
}

export function wordCount(text: string): number {
  return (text.replace(/\[[^\]]*\]/g, " ").match(/[A-Za-z']+/g) ?? []).length;
}

/** Cue ativa em um instante (busca binária). */
export function activeCueIndex(cues: Cue[], time: number): number {
  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].e <= time) lo = mid + 1;
    else if (cues[mid].s > time) hi = mid - 1;
    else return mid;
  }
  return -1;
}
