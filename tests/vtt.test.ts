import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { parseSubtitles, toWebVtt, transcriptForRanges, activeCueIndex, wordCount, parseTimestamp } from "@/lib/vtt";

const srt = fs.readFileSync("data/fixtures/tears-of-steel.en.srt", "utf8");

describe("legendas", () => {
  it("lê SRT real (Tears of Steel) com 76 falas", () => {
    const cues = parseSubtitles(srt);
    expect(cues).toHaveLength(76);
    expect(cues[0]).toEqual({ s: 23, e: 24.5, t: "You're a jerk, Thom." });
  });
  it("converte para WebVTT e relê igual", () => {
    const cues = parseSubtitles(srt);
    const vtt = toWebVtt(cues);
    expect(vtt.startsWith("WEBVTT")).toBe(true);
    expect(parseSubtitles(vtt)).toEqual(cues);
  });
  it("aceita setas '->' do SRT mal formatado e remove tags", () => {
    const cues = parseSubtitles("1\n00:00:01,000 -> 00:00:02,000\n<i>Hello</i> {\\an8}there\n");
    expect(cues).toEqual([{ s: 1, e: 2, t: "Hello there" }]);
  });
  it("extrai transcrição só dos trechos assistidos, com timestamps", () => {
    const cues = parseSubtitles(srt);
    const t = transcriptForRanges(cues, [[0, 60]]);
    expect(t.split("\n")[0]).toBe("[0:23] You're a jerk, Thom.");
    expect(t).not.toContain("Shouldn't you be down there?");
    expect(wordCount(t)).toBeGreaterThan(40);
  });
  it("encontra a fala ativa", () => {
    const cues = parseSubtitles(srt);
    expect(cues[activeCueIndex(cues, 23.7)].t).toContain("jerk");
    expect(activeCueIndex(cues, 10)).toBe(-1);
  });
  it("lê timestamps sem hora", () => {
    expect(parseTimestamp("01:02.500")).toBe(62.5);
  });
});
