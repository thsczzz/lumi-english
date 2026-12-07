/**
 * Revisão espaçada baseada no SM-2.
 * Notas: 0 = errei, 3 = difícil, 4 = bom, 5 = fácil.
 * Sequência típica (acertos "bom"): 1 dia → 3 dias → ~8 dias → ~20 dias...
 */
export type SrsState = { ease: number; intervalDays: number; repetitions: number; lapses: number };
export type Grade = 0 | 3 | 4 | 5;

export const GRADE_LABELS: Record<Grade, string> = { 0: "Errei", 3: "Difícil", 4: "Bom", 5: "Fácil" };

export function nextReview(state: SrsState, grade: Grade, now: Date = new Date()) {
  let { ease, intervalDays, repetitions, lapses } = state;
  if (grade < 3) {
    repetitions = 0;
    lapses += 1;
    intervalDays = 1; // volta amanhã
    ease = Math.max(1.3, ease - 0.2);
  } else {
    repetitions += 1;
    if (repetitions === 1) intervalDays = grade === 5 ? 3 : 1;
    else if (repetitions === 2) intervalDays = grade === 3 ? 2 : grade === 5 ? 6 : 3;
    else intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * ease * (grade === 3 ? 0.8 : grade === 5 ? 1.3 : 1)));
    ease = Math.max(1.3, ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)));
  }
  intervalDays = Math.min(intervalDays, 365);
  const due = new Date(now.getTime() + intervalDays * 86400_000);
  return {
    state: { ease: Math.round(ease * 100) / 100, intervalDays, repetitions, lapses },
    dueAt: due,
    learned: repetitions >= 3 && intervalDays >= 7,
  };
}
