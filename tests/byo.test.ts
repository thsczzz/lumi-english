import { describe, expect, it } from "vitest";
import { buildClozeQuiz, decodeSubtitleBytes, normalizeWord, parseClockInput, parseSubtitleBytes, tokenize } from "@/lib/byo";
import type { Cue } from "@/lib/vtt";

describe("traga seu filme", () => {
  it("lê legenda em UTF-8 e em Windows-1252", () => {
    const srt = "1\n00:00:01,000 --> 00:00:02,500\nCafé déjà vu\n";
    expect(parseSubtitleBytes(new TextEncoder().encode(srt))[0].t).toBe("Café déjà vu");
    const latin = Uint8Array.from([...srt].map((c) => c.charCodeAt(0)));
    expect(decodeSubtitleBytes(latin)).toContain("Café");
  });

  it("separa palavras clicáveis, com contrações", () => {
    const toks = tokenize("I don't know, Sam’s car!");
    expect(toks.filter((t) => t.word).map((t) => t.text)).toEqual(["I", "don't", "know", "Sam’s", "car"]);
    expect(toks.map((t) => t.text).join("")).toBe("I don't know, Sam’s car!");
  });

  it("normaliza palavras", () => {
    expect(normalizeWord("Hello")).toBe("hello");
    expect(normalizeWord("I’m")).toBe("I'm");
    expect(normalizeWord("Don’t")).toBe("don't");
  });

  it("entende o tempo digitado", () => {
    expect(parseClockInput("12:34")).toBe(754);
    expect(parseClockInput("1:05:20")).toBe(3920);
    expect(parseClockInput("45")).toBe(45);
    expect(parseClockInput("12:3x")).toBeNull();
    expect(parseClockInput("")).toBeNull();
  });

  it("monta perguntas de lacuna só com falas do trecho", () => {
    const lines = ["We need to escape tonight", "The engine is broken again", "Nobody believes the captain", "Bring the medicine quickly", "Hello there", "The treasure is hidden underground"];
    const cues: Cue[] = lines.map((t, i) => ({ s: i * 10, e: i * 10 + 5, t }));
    const qs = buildClozeQuiz(cues, 0, 35, 3, 42);
    expect(qs).toHaveLength(3);
    for (const q of qs) {
      expect(q.cueIndex).toBeLessThan(4);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answer);
      const lineWords = cues[q.cueIndex].t.toLowerCase().split(/\W+/);
      expect(q.options.filter((o) => lineWords.includes(o))).toEqual([q.answer]);
      expect(`${q.before}${q.answer}${q.after}`.toLowerCase()).toBe(cues[q.cueIndex].t.toLowerCase());
    }
    // Determinístico
    expect(buildClozeQuiz(cues, 0, 35, 3, 42)).toEqual(qs);
    // Trecho sem falas úteis
    expect(buildClozeQuiz(cues, 40, 45, 3, 1)).toEqual([]);
  });
});
