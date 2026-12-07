export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Cefr = (typeof CEFR_LEVELS)[number];

export const CEFR_INFO: Record<Cefr, { name: string; short: string; description: string }> = {
  A1: { name: "Iniciante", short: "A1", description: "Entende palavras e frases muito simples do dia a dia." },
  A2: { name: "Básico", short: "A2", description: "Entende frases comuns e conversas curtas sobre temas familiares." },
  B1: { name: "Intermediário", short: "B1", description: "Acompanha conversas claras sobre temas conhecidos." },
  B2: { name: "Intermediário avançado", short: "B2", description: "Entende a maior parte de séries e filmes com legenda em inglês." },
  C1: { name: "Avançado", short: "C1", description: "Entende falas rápidas, gírias e ironia com pouca ajuda." },
  C2: { name: "Proficiente", short: "C2", description: "Entende praticamente tudo, inclusive nuances culturais." },
};

export function levelIndex(l: Cefr): number {
  return CEFR_LEVELS.indexOf(l);
}
export function clampLevel(i: number): Cefr {
  return CEFR_LEVELS[Math.max(0, Math.min(CEFR_LEVELS.length - 1, i))];
}
export function isCefr(v: unknown): v is Cefr {
  return typeof v === "string" && (CEFR_LEVELS as readonly string[]).includes(v);
}
