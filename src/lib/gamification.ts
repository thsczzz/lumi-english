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

/** Atualiza a sequência de dias ao registrar estudo em `today`. */
export function updateStreak(lastStudyDay: string | null, today: string, current: number, longest: number) {
  if (lastStudyDay === today) return { current, longest, changed: false };
  const diff = lastStudyDay ? dayDiff(lastStudyDay, today) : Infinity;
  const next = diff === 1 ? current + 1 : 1;
  return { current: next, longest: Math.max(longest, next), changed: true };
}

/** Sequência "viva": se o último estudo foi antes de ontem, ela zerou. */
export function effectiveStreak(lastStudyDay: string | null, today: string, current: number) {
  if (!lastStudyDay) return 0;
  return dayDiff(lastStudyDay, today) <= 1 ? current : 0;
}
