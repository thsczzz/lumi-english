/* Lumi: funções puras da extensão (mesma lógica de src/lib/byo.ts, em JS puro para carregar sem build). */
(function (root) {
  const WORD_RE = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;

  function tokenize(line) {
    const out = [];
    let last = 0;
    for (const m of line.matchAll(WORD_RE)) {
      const i = m.index || 0;
      if (i > last) out.push({ text: line.slice(last, i), word: false });
      out.push({ text: m[0], word: true });
      last = i + m[0].length;
    }
    if (last < line.length) out.push({ text: line.slice(last), word: false });
    return out;
  }

  function normalizeWord(word) {
    const w = word.replace(/’/g, "'");
    if (w === "I" || w.startsWith("I'")) return w;
    return w.toLowerCase();
  }

  /** Limpa o texto da legenda lido da tela (marcas de som, nomes de quem fala, espaços). */
  function cleanCaption(text) {
    return text
      .replace(/\[[^\]]*\]|\([^)]*\)|♪/g, " ")
      .replace(/^\s*-\s*/gm, "")
      .replace(/^[A-Z][A-Z ]{1,20}:\s*/gm, "")
      .replace(/[ \t]+/g, " ")
      .split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  }

  const STOP = new Set(
    "the a an and or but if of to in on at by for with from up out as is are was were be been being am do does did have has had will would shall should can could may might must not no yes this that these those there here then than so too very just it its it's i'm you're he's she's we're they're i you he she we they me him her us them my your his our their what who whom which when where why how all any some each every one two oh okay ok yeah hey hello well now get got go going gonna wanna let let's don't can't won't didn't isn't aren't wasn't weren't i'll you'll i've i'd".split(" "),
  );

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function candidates(line) {
    return tokenize(line).filter((t) => t.word && t.text.length >= 4 && !STOP.has(normalizeWord(t.text).toLowerCase()));
  }

  /**
   * Perguntas "complete a fala". `lines` = falas vistas no trecho; `vocabLines` = todas as falas
   * vistas até agora (de onde saem as opções erradas).
   */
  function buildClozeQuiz(lines, vocabLines, count, seed) {
    const rand = rng(seed || 1);
    const pool = new Set();
    for (const l of vocabLines) for (const t of candidates(l)) pool.add(normalizeWord(t.text));
    const vocab = [...pool];
    const eligible = lines.filter((l) => candidates(l).length > 0);
    for (let i = eligible.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [eligible[i], eligible[j]] = [eligible[j], eligible[i]];
    }
    const out = [];
    for (const raw of eligible) {
      if (out.length >= (count || 3)) break;
      const line = raw.replace(/\n/g, " ");
      const cands = candidates(line);
      const target = cands.reduce((best, t) => (t.text.length > best.text.length ? t : best), cands[0]);
      const answer = normalizeWord(target.text);
      const inLine = new Set(tokenize(line).filter((t) => t.word).map((t) => normalizeWord(t.text)));
      const distractors = vocab.filter((w) => !inLine.has(w) && Math.abs(w.length - answer.length) <= 3);
      const fallback = vocab.filter((w) => !inLine.has(w) && !distractors.includes(w));
      const picks = [];
      const take = (list) => {
        const copy = [...list];
        while (picks.length < 3 && copy.length) picks.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]);
      };
      take(distractors);
      take(fallback);
      if (picks.length < 3) continue;
      const options = [...picks, answer];
      for (let k = options.length - 1; k > 0; k--) {
        const j = Math.floor(rand() * (k + 1));
        [options[k], options[j]] = [options[j], options[k]];
      }
      let pos = 0;
      let start = -1;
      for (const t of tokenize(line)) {
        if (t.word && t.text === target.text) { start = pos; break; }
        pos += t.text.length;
      }
      if (start === -1) continue;
      out.push({ before: line.slice(0, start), after: line.slice(start + target.text.length), answer, options });
    }
    return out;
  }

  const api = { tokenize, normalizeWord, cleanCaption, buildClozeQuiz };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LumiLib = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
