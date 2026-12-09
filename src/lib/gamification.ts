export const XP = {
  correctAnswer: 10,
  wrongAnswer: 2,
  activityCompleted: 20,
  perfectActivity: 15,
  videoCompleted: 50,
  review: 4,
  wordSaved: 2,
} as const;

/** Nível de progresso (diferente do CEFR): curva suave. */
export function progressLevel(xp: number) {
  let level = 1;
  let needed = 100;
  let remaining = xp;
  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = Math.round(needed * 1.25);
  }
  return { level, intoLevel: remaining, needed, pct: Math.round((remaining / needed) * 100) };
}

/** Data local (YYYY-MM-DD) no fuso do usuário. */
export function localDay(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400_000);
}

/** Protetor de sequência: cobre um dia sem estudo. Ganha 1 a cada 7 dias seguidos. */
export const MAX_FREEZES = 2;
export const FREEZE_EVERY_DAYS = 7;

/**
 * Atualiza a sequência ao registrar estudo em `today` (mesma regra do SQL `record_study`).
 * Dias perdidos são cobertos pelos protetores, se houver o suficiente.
 */
export function updateStreak(lastStudyDay: string | null, today: string, current: number, longest: number, freezes = 0) {
  if (lastStudyDay === today) return { current, longest, freezes, freezesUsed: 0, freezeEarned: false, changed: false };
  const diff = lastStudyDay ? dayDiff(lastStudyDay, today) : Infinity;
  if (diff < 0) return { current, longest, freezes, freezesUsed: 0, freezeEarned: false, changed: false };
  const missed = diff - 1;
  const covered = diff === 1 || (missed > 0 && missed <= freezes);
  const freezesUsed = covered && missed > 0 ? missed : 0;
  const next = covered ? current + 1 : 1;
  let left = freezes - freezesUsed;
  const freezeEarned = next % FREEZE_EVERY_DAYS === 0 && left < MAX_FREEZES;
  if (freezeEarned) left += 1;
  return { current: next, longest: Math.max(longest, next), freezes: left, freezesUsed, freezeEarned, changed: true };
}

/** Sequência "viva": zera se os dias sem estudo passam do número de protetores. */
export function effectiveStreak(lastStudyDay: string | null, today: string, current: number, freezes = 0) {
  if (!lastStudyDay) return 0;
  const diff = dayDiff(lastStudyDay, today);
  return diff <= 1 || diff - 1 <= freezes ? current : 0;
}

/** Situação do hábito hoje, para o painel. */
export function streakStatus(lastStudyDay: string | null, today: string, current: number, freezes = 0) {
  const streak = effectiveStreak(lastStudyDay, today, current, freezes);
  const diff = lastStudyDay ? dayDiff(lastStudyDay, today) : Infinity;
  return {
    streak,
    studiedToday: diff === 0,
    /** Ainda não estudou hoje e tem uma sequência para perder. */
    atRisk: streak > 0 && diff >= 1,
    /** Protetores que serão gastos se estudar hoje (dias já perdidos). */
    freezesPending: streak > 0 && diff > 1 ? diff - 1 : 0,
  };
}

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365] as const;

/** Próximo marco de sequência e quanto falta. */
export function nextStreakMilestone(streak: number) {
  const target = STREAK_MILESTONES.find((m) => m > streak) ?? Math.ceil((streak + 1) / 100) * 100;
  return { target, remaining: target - streak };
}
