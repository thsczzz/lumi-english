import { describe, expect, it } from "vitest";
import { nextReview } from "@/lib/srs";
import { scorePlacement, PLACEMENT_ITEMS, publicPlacementItems } from "@/lib/placement";
import { planQuestionSkills, suggestLevelChange, updateEwma } from "@/lib/adaptive";
import { updateStreak, effectiveStreak, progressLevel, streakStatus, nextStreakMilestone } from "@/lib/gamification";

describe("revisão espaçada", () => {
  it("segue 1 dia → 3 dias → mais dias com acertos", () => {
    let s = { ease: 2.5, intervalDays: 0, repetitions: 0, lapses: 0 };
    const i: number[] = [];
    for (let k = 0; k < 4; k++) { const r = nextReview(s, 4); s = r.state; i.push(s.intervalDays); }
    expect(i[0]).toBe(1);
    expect(i[1]).toBe(3);
    expect(i[2]).toBeGreaterThan(5);
    expect(i[3]).toBeGreaterThan(i[2]);
  });
  it("erro volta para amanhã e reduz a facilidade", () => {
    const r = nextReview({ ease: 2.5, intervalDays: 20, repetitions: 4, lapses: 0 }, 0);
    expect(r.state.intervalDays).toBe(1);
    expect(r.state.ease).toBeLessThan(2.5);
    expect(r.state.lapses).toBe(1);
  });
});

describe("nivelamento", () => {
  it("não envia gabarito ao cliente", () => {
    expect(publicPlacementItems().every((i) => !("answer" in i))).toBe(true);
  });
  it("tudo certo = C2; nada certo = A1", () => {
    const all = Object.fromEntries(PLACEMENT_ITEMS.map((i) => [i.id, i.answer]));
    expect(scorePlacement(all).level).toBe("C2");
    expect(scorePlacement({}).level).toBe("A1");
  });
  it("acertar só até B1 = B1", () => {
    const ans = Object.fromEntries(PLACEMENT_ITEMS.filter((i) => ["A1", "A2", "B1"].includes(i.level)).map((i) => [i.id, i.answer]));
    expect(scorePlacement(ans).level).toBe("B1");
  });
});

describe("personalização", () => {
  it("aumenta perguntas da habilidade mais fraca", () => {
    const stats = [
      { skill: "expressions" as const, attempts: 10, correct: 2, recentAccuracy: 0.2 },
      { skill: "vocabulary" as const, attempts: 10, correct: 10, recentAccuracy: 0.95 },
    ];
    const plan = planQuestionSkills(stats, 5, () => 0.5);
    expect(plan[0]).toBe("expressions");
    expect(plan.filter((s) => s === "expressions").length).toBe(2);
  });
  it("não muda nível com uma única atividade", () => {
    const recent = Array.from({ length: 40 }, () => ({ correct: true, activityId: "a" }));
    expect(suggestLevelChange("B1", recent)).toBeNull();
  });
  it("sugere subir com muitos acertos em várias atividades", () => {
    const recent = Array.from({ length: 40 }, (_, i) => ({ correct: i % 10 !== 0, activityId: "a" + (i % 6) }));
    expect(suggestLevelChange("B1", recent)).toBe("B2");
  });
  it("média móvel reage a erros", () => {
    expect(updateEwma(0.8, false, 10)).toBeLessThan(0.8);
  });
});

describe("gamificação", () => {
  it("sequência de dias", () => {
    expect(updateStreak("2026-01-01", "2026-01-02", 3, 5).current).toBe(4);
    expect(updateStreak("2026-01-01", "2026-01-04", 3, 5).current).toBe(1);
    expect(updateStreak("2026-01-02", "2026-01-02", 3, 5).changed).toBe(false);
    expect(effectiveStreak("2026-01-01", "2026-01-05", 9)).toBe(0);
  });

  it("protetor de sequência cobre dias perdidos", () => {
    // Perdeu 1 dia com 1 protetor: a sequência continua
    const a = updateStreak("2026-01-01", "2026-01-03", 3, 5, 1);
    expect(a).toMatchObject({ current: 4, freezes: 0, freezesUsed: 1 });
    // Perdeu 2 dias com 1 protetor: zera e mantém o protetor
    expect(updateStreak("2026-01-01", "2026-01-04", 3, 5, 1)).toMatchObject({ current: 1, freezes: 1, freezesUsed: 0 });
    // Ganha protetor ao chegar a 7 dias, até o máximo
    expect(updateStreak("2026-01-06", "2026-01-07", 6, 6, 0)).toMatchObject({ current: 7, freezes: 1, freezeEarned: true });
    expect(updateStreak("2026-01-06", "2026-01-07", 13, 13, 2)).toMatchObject({ current: 14, freezes: 2, freezeEarned: false });
    expect(effectiveStreak("2026-01-01", "2026-01-03", 9, 1)).toBe(9);
    expect(effectiveStreak("2026-01-01", "2026-01-04", 9, 1)).toBe(0);
  });

  it("situação do hábito e próximo marco", () => {
    expect(streakStatus("2026-01-02", "2026-01-02", 4)).toMatchObject({ streak: 4, studiedToday: true, atRisk: false });
    expect(streakStatus("2026-01-01", "2026-01-02", 4)).toMatchObject({ streak: 4, atRisk: true, freezesPending: 0 });
    expect(streakStatus("2026-01-01", "2026-01-03", 4, 1)).toMatchObject({ streak: 4, atRisk: true, freezesPending: 1 });
    expect(streakStatus(null, "2026-01-03", 0)).toMatchObject({ streak: 0, atRisk: false });
    expect(nextStreakMilestone(0)).toEqual({ target: 3, remaining: 3 });
    expect(nextStreakMilestone(7)).toEqual({ target: 14, remaining: 7 });
    expect(nextStreakMilestone(400).target).toBe(500);
  });
  it("níveis de XP", () => {
    expect(progressLevel(0).level).toBe(1);
    expect(progressLevel(100).level).toBe(2);
  });
});
