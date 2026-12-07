import { describe, expect, it } from "vitest";
import { segmentLine } from "@/lib/glossary";
import { pickQuestions } from "@/lib/question-picker";

describe("segmentLine", () => {
  it("marca palavras e expressões, preferindo a mais longa", () => {
    const terms = ["watch out", "watch", "safe"];
    const segs = segmentLine("Watch out! It's not safe here. Watch it.", terms);
    expect(segs.filter((s) => s.term !== null).map((s) => [s.text, s.term])).toEqual([["Watch out", 0], ["safe", 2], ["Watch", 1]]);
    expect(segs.map((s) => s.text).join("")).toBe("Watch out! It's not safe here. Watch it.");
  });
  it("respeita limites de palavra e apóstrofos curvos", () => {
    expect(segmentLine("unsafe", ["safe"]).every((s) => s.term === null)).toBe(true);
    expect(segmentLine("I don’t know", ["don't"]).find((s) => s.term === 0)?.text).toBe("don’t");
  });
  it("sem glossário devolve a fala inteira", () => {
    expect(segmentLine("Hello", [])).toEqual([{ text: "Hello", term: null }]);
  });
});

describe("pickQuestions", () => {
  const q = (id: string, t: number, skill: "vocabulary" | "listening" | "grammar" | "interpretation" | "expressions", lvl: "A2" | "B1" | "C1" | null = null) => ({ id, time_seconds: t, skill, cefr_level: lvl });
  it("devolve todas (em ordem de tempo) quando cabem no limite", () => {
    expect(pickQuestions([q("b", 50, "grammar"), q("a", 10, "vocabulary")], { ranges: [], level: null, stats: [], max: 5 }).map((x) => x.id)).toEqual(["a", "b"]);
  });
  it("prioriza o trecho assistido, habilidades variadas e o nível do aluno", () => {
    const pool = [q("fora", 20, "vocabulary"), q("v1", 400, "vocabulary"), q("v2", 410, "vocabulary"), q("g", 420, "grammar"), q("dificil", 430, "listening", "C1"), q("facil", 440, "listening", "B1")];
    const out = pickQuestions(pool, { ranges: [[300, 600]], level: "B1", stats: [], max: 3 }).map((x) => x.id);
    expect(out).toHaveLength(3);
    expect(out).not.toContain("fora");
    expect(out).toContain("g");
    expect(out).toContain("facil");
  });
  it("dá mais espaço para a habilidade mais fraca", () => {
    const pool = [q("v", 10, "vocabulary"), q("g", 20, "grammar"), q("l", 30, "listening")];
    const stats = [{ skill: "grammar" as const, attempts: 10, correct: 2, recentAccuracy: 0.2 }, { skill: "vocabulary" as const, attempts: 10, correct: 10, recentAccuracy: 1 }, { skill: "listening" as const, attempts: 10, correct: 9, recentAccuracy: 0.9 }];
    expect(pickQuestions(pool, { ranges: [], level: null, stats, max: 1 }).map((x) => x.id)).toEqual(["g"]);
  });
});
