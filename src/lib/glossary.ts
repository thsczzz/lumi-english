/**
 * Divide uma fala em pedaços, marcando os termos do glossário (palavras ou expressões).
 * Ignora maiúsculas/minúsculas, respeita limites de palavra e prefere o termo mais longo.
 */
export type Segment = { text: string; term: number | null };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function segmentLine(line: string, terms: string[]): Segment[] {
  const list = terms.map((t, i) => ({ t: t.trim(), i })).filter((x) => x.t).sort((a, b) => b.t.length - a.t.length);
  if (!list.length || !line) return [{ text: line, term: null }];
  // Aceita apóstrofo reto ou curvo e espaços variáveis dentro da expressão
  const source = list.map((x) => escape(x.t).replace(/'/g, "['’]").replace(/\s+/g, "\\s+")).join("|");
  const re = new RegExp(`(?<![A-Za-z'’])(${source})(?![A-Za-z'’])`, "gi");
  const out: Segment[] = [];
  let last = 0;
  for (const m of line.matchAll(re)) {
    const start = m.index ?? 0;
    if (start > last) out.push({ text: line.slice(last, start), term: null });
    const norm = m[0].toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ");
    const hit = list.find((x) => x.t.toLowerCase().replace(/\s+/g, " ") === norm);
    out.push({ text: m[0], term: hit ? hit.i : null });
    last = start + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last), term: null });
  return out;
}
