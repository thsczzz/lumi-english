import { describe, expect, it } from "vitest";
import { WatchTracker, creditHeartbeat, applyCredit, mergeRanges } from "@/lib/watch-time";

function play(tr: WatchTracker, from: number, seconds: number, rate = 1, t0 = 0, step = 0.25) {
  let now = t0;
  let pos = from;
  tr.sample({ currentTime: pos, paused: false, seeking: false, playbackRate: rate, now });
  for (let i = 0; i < seconds / step; i++) {
    now += step * 1000;
    pos += step * rate;
    tr.sample({ currentTime: pos, paused: false, seeking: false, playbackRate: rate, now });
  }
  return { now, pos };
}

describe("rastreador de tempo efetivo", () => {
  it("conta reprodução contínua", () => {
    const tr = new WatchTracker();
    play(tr, 0, 30);
    const r = tr.drain();
    expect(r).toHaveLength(1);
    expect(r[0][1] - r[0][0]).toBeCloseTo(30, 1);
  });
  it("não conta tempo pausado", () => {
    const tr = new WatchTracker();
    const { now, pos } = play(tr, 0, 10);
    // pausado por 60s
    tr.sample({ currentTime: pos, paused: true, seeking: false, playbackRate: 1, now: now + 60000 });
    tr.sample({ currentTime: pos, paused: true, seeking: false, playbackRate: 1, now: now + 120000 });
    const total = tr.drain().reduce((a, [x, y]) => a + y - x, 0);
    expect(total).toBeCloseTo(10, 1);
  });
  it("não dá crédito para avanço manual (seek)", () => {
    const tr = new WatchTracker();
    const { now } = play(tr, 0, 10);
    // pula de 10s para 200s
    tr.sample({ currentTime: 200, paused: false, seeking: false, playbackRate: 1, now: now + 250 });
    play(tr, 200, 5, 1, now + 250);
    const ranges = tr.drain();
    const total = ranges.reduce((a, [x, y]) => a + y - x, 0);
    expect(total).toBeLessThan(16);
    expect(ranges.some(([a, b]) => a < 100 && b > 100)).toBe(false);
  });
  it("respeita a velocidade 2x (conta mídia reproduzida)", () => {
    const tr = new WatchTracker();
    play(tr, 0, 10, 2);
    const total = tr.drain().reduce((a, [x, y]) => a + y - x, 0);
    expect(total).toBeCloseTo(20, 0);
  });
});

describe("validação no servidor", () => {
  it("aceita o que é fisicamente possível", () => {
    const r = creditHeartbeat({ ranges: [[0, 15]], wallSecondsSinceLast: 15, videoDuration: 700 });
    expect(r.credited).toBe(15);
    expect(r.rejected).toBe(0);
  });
  it("rejeita crédito impossível (ex.: cliente forjado)", () => {
    const r = creditHeartbeat({ ranges: [[0, 300]], wallSecondsSinceLast: 10, videoDuration: 700 });
    expect(r.credited).toBeLessThanOrEqual(24);
    expect(r.rejected).toBeGreaterThan(270);
  });
  it("limita os trechos à duração do vídeo", () => {
    const r = creditHeartbeat({ ranges: [[690, 720]], wallSecondsSinceLast: 60, videoDuration: 700 });
    expect(r.credited).toBe(10);
  });
  it("fecha checkpoint ao atingir 5 minutos e carrega o excedente", () => {
    let state = { creditedSinceCheckpoint: 290, segmentRanges: mergeRanges([[0, 290]]) };
    const res = applyCredit(state, { credited: 15, rejected: 0, ranges: [[290, 305]] }, 300);
    expect(res.checkpoint).not.toBeNull();
    expect(res.checkpoint!.ranges).toEqual([[0, 305]]);
    expect(res.state.creditedSinceCheckpoint).toBe(5);
    state = res.state;
    const res2 = applyCredit(state, { credited: 10, rejected: 0, ranges: [[305, 315]] }, 300);
    expect(res2.checkpoint).toBeNull();
    expect(res2.state.creditedSinceCheckpoint).toBe(15);
  });
});
