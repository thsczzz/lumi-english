import { levelIndex, type Cefr } from "./cefr";
import { skillWeights, type Skill, type SkillStat } from "./adaptive";
import type { Range } from "./vtt";

export type PickableQuestion = { id: string; time_seconds: number; skill: Skill; cefr_level?: Cefr | null };

/**
 * Escolhe as perguntas da pausa sem IA, mas de forma adaptativa:
 * prioriza o trecho realmente assistido, as habilidades mais fracas do aluno e o nível dele.
 */
export function pickQuestions<Q extends PickableQuestion>(pool: Q[], opts: { ranges: Range[]; level: Cefr | null; stats: SkillStat[]; max: number }): Q[] {
  if (pool.length <= opts.max) return [...pool].sort((a, b) => a.time_seconds - b.time_seconds);
  const weights = skillWeights(opts.stats);
  const inRanges = (t: number) => opts.ranges.some(([a, b]) => t >= a - 5 && t <= b + 5);
  const lvl = opts.level ? levelIndex(opts.level) : null;
  const score = (q: Q) => {
    let s = weights[q.skill] ?? 1;
    if (inRanges(q.time_seconds)) s += 2;
    if (lvl !== null && q.cefr_level) s -= Math.abs(levelIndex(q.cefr_level) - lvl) * 0.6;
    return s;
  };
  const chosen: Q[] = [];
  const remaining = [...pool].sort((a, b) => score(b) - score(a) || a.time_seconds - b.time_seconds);
  // Variedade: evita repetir a mesma habilidade enquanto houver outras
  while (chosen.length < opts.max && remaining.length) {
    const usedSkills = new Set(chosen.map((c) => c.skill));
    const idx = remaining.findIndex((q) => !usedSkills.has(q.skill));
    chosen.push(remaining.splice(idx >= 0 ? idx : 0, 1)[0]);
  }
  return chosen.sort((a, b) => a.time_seconds - b.time_seconds);
}
