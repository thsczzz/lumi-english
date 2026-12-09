import { describe, expect, it } from "vitest";
import { dedupePrompts, snapTime, splitWindows, transcriptFor } from "@/lib/ai-questions";
import type { Cue } from "@/lib/vtt";

const cue = (s: number, e: number, t: string): Cue => ({ s, e, t });

describe("splitWindows", () => {
  it("divide em trechos de 2 pausas e ignora trechos sem fala", () => {
    const cues = [cue(10, 12, "Hello there my friend, how are you doing today?"), cue(1300, 1302, "We need to go now"), cue(2500, 2504, "Bye")];
    const w = splitWindows(cues, 600, 5);
    expect(w.map((x) => [x.start, x.end])).toEqual([[0, 1200], [1200, 2400], [2400, 3600]]);
    expect(w.every((x) => x.target >= 1)).toBe(true);
  });
  it("pede mais perguntas quando há bastante fala, até 3 por pausa", () => {
    const many = Array.from({ length: 200 }, (_, i) => cue(i * 6, i * 6 + 5, "this is a line with quite a few english words in it"));
    const [first] = splitWindows(many, 600, 5);
    expect(first.target).toBe(6);
    expect(splitWindows(many, 600, 2)[0].target).toBe(4);
  });
  it("sem legenda, sem trechos", () => expect(splitWindows([], 600, 5)).toEqual([]));
});

describe("snapTime", () => {
  const cues = [cue(60, 64, "Hurry, Emo!")];
  it("move para o fim da fala quando cai no meio", () => expect(snapTime(62, cues, 0, 1200)).toBe(64));
  it("prende dentro do trecho", () => {
    expect(snapTime(5000, cues, 0, 1200)).toBe(1200);
    expect(snapTime(Number.NaN, cues, 600, 1200)).toBe(600);
  });
});

describe("transcriptFor / dedupePrompts", () => {
  it("formata com tempos", () => expect(transcriptFor([cue(65, 67, "Hi\nthere")])).toBe("[1:05-1:07] Hi there"));
  it("remove repetidas, inclusive as já cadastradas", () => {
    const out = dedupePrompts([{ prompt: "O que significa \"hurry\"?" }, { prompt: "o que significa hurry" }, { prompt: "Nova?" }], ["Nova"]);
    expect(out).toHaveLength(1);
  });
});
