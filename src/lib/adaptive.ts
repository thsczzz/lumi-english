/**
 * Personalização: escolhe a distribuição de habilidades das perguntas,
 * identifica pontos fortes/fracos e sugere mudança de nível somente
 * com base em muitas respostas ao longo do tempo.
 */
import { CEFR_LEVELS, clampLevel, levelIndex, type Cefr } from "./cefr";

export const SKILLS = ["vocabulary", "listening", "grammar", "interpretation", "expressions"] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_LABELS: Record<Skill, string> = {
  vocabulary: "Vocabulário",
  listening: "Listening",
  grammar: "Gramática",
  interpretation: "Interpretação",
  expressions: "Expressões",
};

export type SkillStat = { skill: Skill; attempts: number; correct: number; recentAccuracy: number };

/** Média móvel exponencial: respostas recentes pesam mais. */
export function updateEwma(prev: number, correct: boolean, attempts: number) {
  const alpha = attempts < 5 ? 0.35 : 0.2;
  return Math.round((prev * (1 - alpha) + (correct ? 1 : 0) * alpha) * 10000) / 10000;
}

export function skillWeights(stats: SkillStat[]): Record<Skill, number> {
  const out = {} as Record<Skill, number>;
  for (const s of SKILLS) {
    const st = stats.find((x) => x.skill === s);
    if (!st || st.attempts < 4) out[s] = 1; // pouca informação: peso neutro
    else out[s] = 0.6 + (1 - st.recentAccuracy) * 2.4; // fraco => até 3x mais perguntas
  }
  return out;
}

/**
 * Monta a lista de habilidades para N perguntas: garante variedade
 * (sem repetir antes de cobrir as mais relevantes) e favorece as fracas.
 */
export function planQuestionSkills(stats: SkillStat[], count: number, rand: () => number = Math.random): Skill[] {
  const weights = skillWeights(stats);
  const ranked = [...SKILLS].sort((a, b) => weights[b] - weights[a] || (rand() - 0.5));
  const plan: Skill[] = [];
  // 1ª passada: habilidades distintas, por prioridade
  for (const s of ranked) if (plan.length < count) plan.push(s);
  // Se a mais fraca é muito mais fraca, troca a última por mais uma dela
  const top = ranked[0];
  if (count >= 4 && weights[top] >= 2 && plan.filter((s) => s === top).length === 1) plan[plan.length - 1] = top;
  return plan;
}

export function questionCountFor(transcriptWords: number, min = 3, max = 5) {
  if (transcriptWords < 40) return min;
  if (transcriptWords < 120) return Math.min(max, min + 1);
  return max;
}

export function strengthsAndWeaknesses(stats: SkillStat[]) {
  const known = stats.filter((s) => s.attempts >= 4);
  const strengths = known.filter((s) => s.recentAccuracy >= 0.8).map((s) => s.skill);
  const weaknesses = known.filter((s) => s.recentAccuracy < 0.6).sort((a, b) => a.recentAccuracy - b.recentAccuracy).map((s) => s.skill);
  return { strengths, weaknesses };
}

/**
 * Sugere subir/descer de nível só com evidência suficiente:
 * ≥ minAnswers respostas recentes vindas de ≥ 4 atividades diferentes.
 */
export function suggestLevelChange(
  current: Cefr,
  recent: { correct: boolean; activityId: string }[],
  minAnswers = 30,
): Cefr | null {
  if (recent.length < minAnswers) return null;
  const activities = new Set(recent.map((r) => r.activityId)).size;
  if (activities < 4) return null;
  const acc = recent.filter((r) => r.correct).length / recent.length;
  const i = levelIndex(current);
  if (acc >= 0.85 && i < CEFR_LEVELS.length - 1) return clampLevel(i + 1);
  if (acc <= 0.45 && i > 0) return clampLevel(i - 1);
  return null;
}

/** Recomendação de conteúdo: nível próximo, não concluído, categorias que o aluno curte. */
export type RecVideo = { id: string; cefr_level: Cefr; category_id: string | null; duration_seconds: number; difficulty: number };
export function scoreVideoForUser(
  v: RecVideo,
  ctx: { level: Cefr; completed: Set<string>; inProgress: Set<string>; favoriteCategories: Map<string, number>; weakListening: boolean },
) {
  if (ctx.completed.has(v.id)) return -100;
  const dist = levelIndex(v.cefr_level) - levelIndex(ctx.level);
  let score = 10 - Math.abs(dist) * 4 + (dist === 1 ? 2 : 0); // um nível acima = desafio saudável
  if (ctx.inProgress.has(v.id)) score += 6;
  if (v.category_id) score += Math.min(4, (ctx.favoriteCategories.get(v.category_id) ?? 0) * 1.5);
  if (ctx.weakListening && v.duration_seconds > 0 && v.duration_seconds < 20 * 60) score += 2;
  if (ctx.weakListening && v.difficulty >= 4) score -= 2;
  return score;
}
