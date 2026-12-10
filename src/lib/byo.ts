/**
 * "Traga seu filme": utilitários puros (sem rede, sem IA).
 * O aluno usa o vídeo e a legenda que ele mesmo tem; nada é enviado ao servidor.
 */
import { parseSubtitles, type Cue } from "./vtt";

/** Lê o arquivo de legenda tentando UTF-8 e, se falhar, Windows-1252 (comum em .srt antigos). */
export function decodeSubtitleBytes(bytes: ArrayBuffer | Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function parseSubtitleBytes(bytes: ArrayBuffer | Uint8Array): Cue[] {
  return parseSubtitles(decodeSubtitleBytes(bytes));
}

export type Token = { text: string; word: boolean };
const WORD_RE = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;

/** Divide uma fala em palavras clicáveis e o que fica entre elas (espaços, pontuação). */
export function tokenize(line: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  for (const m of line.matchAll(WORD_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ text: line.slice(last, i), word: false });
    out.push({ text: m[0], word: true });
    last = i + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last), word: false });
  return out;
}

/** Forma da palavra para salvar: minúscula, apóstrofo reto. Mantém "I" maiúsculo. */
export function normalizeWord(word: string): string {
  const w = word.replace(/’/g, "'");
  if (w === "I" || w.startsWith("I'")) return w;
  return w.toLowerCase();
}

/** "1:02:03", "62:03" ou "45" (segundos) → segundos. */
export function parseClockInput(raw: string): number | null {
  const parts = raw.trim().split(":").map((p) => p.trim());
  if (!parts.length || parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.map(Number).reduce((acc, n) => acc * 60 + n, 0);
}

// Palavras muito comuns não viram pergunta de lacuna.
const STOP = new Set(
  "the a an and or but if of to in on at by for with from up out as is are was were be been being am do does did have has had will would shall should can could may might must not no yes this that these those there here then than so too very just it its it's i'm you're he's she's we're they're i you he she we they me him her us them my your his our their what who whom which when where why how all any some each every one two oh okay ok yeah hey hello well now get got go going gonna wanna let let's don't can't won't didn't isn't aren't wasn't weren't i'll you'll i've i'd".split(" "),
);

export type ClozeQuestion = { cueIndex: number; before: string; after: string; answer: string; options: string[] };

/** Gerador determinístico simples (mulberry32) para as perguntas não mudarem a cada render. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function candidates(line: string) {
  return tokenize(line).filter((t) => t.word && t.text.length >= 4 && !STOP.has(normalizeWord(t.text).toLowerCase()));
}

/**
 * Monta perguntas "complete a fala" a partir das falas de um trecho.
 * Cada pergunta esconde uma palavra e oferece 4 opções tiradas da própria legenda.
 */
export function buildClozeQuiz(cues: Cue[], from: number, to: number, count = 3, seed = 1): ClozeQuestion[] {
  const rand = rng(seed);
  const pool = new Set<string>();
  for (const c of cues) for (const t of candidates(c.t)) pool.add(normalizeWord(t.text));
  const vocab = [...pool];

  const eligible = cues
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.e > from && c.s < to && candidates(c.t).length > 0);
  // Embaralha e pega falas diferentes
  for (let i = eligible.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [eligible[i], eligible[j]] = [eligible[j], eligible[i]];
  }
  const out: ClozeQuestion[] = [];
  for (const { c, i } of eligible) {
    if (out.length >= count) break;
    const line = c.t.replace(/\n/g, " ");
    const cands = candidates(line);
    // Prefere a palavra mais longa (costuma ser a mais "estudável")
    const target = cands.reduce((best, t) => (t.text.length > best.text.length ? t : best), cands[0]);
    const answer = normalizeWord(target.text);
    // Opções erradas não podem estar na própria fala (confundiria o aluno)
    const inLine = new Set(tokenize(line).filter((t) => t.word).map((t) => normalizeWord(t.text)));
    const distractors = vocab.filter((w) => !inLine.has(w) && Math.abs(w.length - answer.length) <= 3);
    const fallback = vocab.filter((w) => !inLine.has(w) && !distractors.includes(w));
    const picks: string[] = [];
    const take = (list: string[]) => {
      const copy = [...list];
      while (picks.length < 3 && copy.length) picks.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]);
    };
    take(distractors);
    take(fallback);
    if (picks.length < 3) continue; // legenda pequena demais para ter opções
    const options = [...picks, answer];
    for (let k = options.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1));
      [options[k], options[j]] = [options[j], options[k]];
    }
    // Localiza a ocorrência escolhida na fala para recortar antes/depois
    const toks = tokenize(line);
    let pos = 0;
    let start = -1;
    for (const t of toks) {
      if (t === target || (start === -1 && t.word && t.text === target.text)) { start = pos; break; }
      pos += t.text.length;
    }
    if (start === -1) continue;
    out.push({ cueIndex: i, before: line.slice(0, start), after: line.slice(start + target.text.length), answer, options });
  }
  return out.sort((a, b) => a.cueIndex - b.cueIndex);
}
