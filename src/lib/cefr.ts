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

/** Trilha principal do Lumi: do A1 ao B2 (C1/C2 ficam como "depois"). */
export const PATH_LEVELS = ["A1", "A2", "B1", "B2"] as const satisfies readonly Cefr[];

/** O que o aluno consegue fazer ao terminar cada nível, em linguagem simples. */
export const CAN_DO: Record<Cefr, { goal: string; items: string[]; watch: string }> = {
  A1: {
    goal: "Primeiros passos",
    items: ["Entender cumprimentos, números e frases do dia a dia", "Reconhecer as palavras mais comuns das cenas", "Se apresentar e falar de você em frases curtas"],
    watch: "Curtas e animações com pouca fala, legenda em inglês + português",
  },
  A2: {
    goal: "Conversas simples",
    items: ["Acompanhar diálogos curtos e lentos", "Entender perguntas e respostas sobre rotina, compras e família", "Usar passado e futuro simples"],
    watch: "Animações e cenas do cotidiano, legenda em inglês",
  },
  B1: {
    goal: "Assistir com legenda em inglês",
    items: ["Acompanhar a história de séries com legenda em inglês", "Entender expressões comuns e phrasal verbs", "Contar o que aconteceu num episódio"],
    watch: "Séries e filmes com fala clara, legenda em inglês",
  },
  B2: {
    goal: "Séries e filmes quase sem ajuda",
    items: ["Entender a maior parte de séries e filmes", "Pegar piadas, ironia e gírias comuns", "Conversar com naturalidade sobre vários assuntos"],
    watch: "Qualquer série ou filme, com legenda em inglês ou sem legenda",
  },
  C1: { goal: "Avançado", items: ["Entender falas rápidas e sotaques variados"], watch: "Qualquer conteúdo, sem legenda" },
  C2: { goal: "Proficiente", items: ["Entender praticamente tudo, inclusive nuances culturais"], watch: "Qualquer conteúdo" },
};

/** Regra para subir de nível (mesma de suggestLevelChange em adaptive.ts). */
export const LEVEL_UP_RULE = { minAnswers: 30, minActivities: 4, accuracy: 0.85 } as const;
