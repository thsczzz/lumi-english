/**
 * Teste de nivelamento curado (não depende de IA, para ser rápido, gratuito e consistente).
 * 18 itens, 3 por nível, cobrindo vocabulário, gramática e interpretação de diálogos.
 * O gabarito fica no servidor; o cliente recebe apenas enunciado e opções.
 */
import { CEFR_LEVELS, type Cefr } from "./cefr";

export type PlacementItem = {
  id: string;
  level: Cefr;
  skill: "vocabulary" | "grammar" | "interpretation" | "expressions";
  prompt: string;
  context?: string;
  options: string[];
  answer: number;
};

export const PLACEMENT_ITEMS: PlacementItem[] = [
  { id: "a1-1", level: "A1", skill: "vocabulary", prompt: "O que significa \"Good morning\"?", options: ["Boa noite", "Bom dia", "Até logo", "Obrigado"], answer: 1 },
  { id: "a1-2", level: "A1", skill: "grammar", prompt: "Complete: \"She ___ a teacher.\"", options: ["am", "are", "is", "be"], answer: 2 },
  { id: "a1-3", level: "A1", skill: "interpretation", context: "— What's your name?\n— I'm Anna.", prompt: "O que a pessoa perguntou?", options: ["A idade", "O nome", "A cidade", "A profissão"], answer: 1 },
  { id: "a2-1", level: "A2", skill: "grammar", prompt: "Complete: \"Yesterday I ___ to the cinema.\"", options: ["go", "goes", "went", "going"], answer: 2 },
  { id: "a2-2", level: "A2", skill: "vocabulary", prompt: "\"I'm starving\" quer dizer:", options: ["Estou com muita fome", "Estou cansado", "Estou atrasado", "Estou com frio"], answer: 0 },
  { id: "a2-3", level: "A2", skill: "interpretation", context: "— Can you help me with these boxes?\n— Sure, give me a second.", prompt: "Qual é a resposta da segunda pessoa?", options: ["Recusa ajudar", "Vai ajudar em um instante", "Pede dinheiro", "Diz que está ocupada o dia todo"], answer: 1 },
  { id: "b1-1", level: "B1", skill: "grammar", prompt: "Complete: \"If it rains tomorrow, we ___ at home.\"", options: ["stay", "will stay", "stayed", "would stayed"], answer: 1 },
  { id: "b1-2", level: "B1", skill: "expressions", prompt: "\"Never mind\" é usado para dizer:", options: ["Deixa pra lá", "Nunca mais", "Preste atenção", "Não se preocupe com a mente"], answer: 0 },
  { id: "b1-3", level: "B1", skill: "interpretation", context: "— I thought you were going to call me.\n— Sorry, my phone died.", prompt: "Por que a pessoa não ligou?", options: ["Esqueceu", "O celular descarregou", "Estava dormindo", "Não quis ligar"], answer: 1 },
  { id: "b2-1", level: "B2", skill: "grammar", prompt: "Complete: \"By the time we arrived, the movie ___.\"", options: ["already started", "has already started", "had already started", "was already start"], answer: 2 },
  { id: "b2-2", level: "B2", skill: "expressions", prompt: "\"It's not my cup of tea\" significa:", options: ["Não é meu estilo / não gosto muito", "Não é minha xícara", "Não estou com sede", "Não é minha vez"], answer: 0 },
  { id: "b2-3", level: "B2", skill: "interpretation", context: "— You could've told me you were leaving.\n— I didn't want to make a big deal out of it.", prompt: "O que a segunda pessoa quis dizer?", options: ["Que não queria fazer alarde", "Que não sabia que ia embora", "Que queria uma festa", "Que estava com raiva"], answer: 0 },
  { id: "c1-1", level: "C1", skill: "grammar", prompt: "Escolha a frase correta:", options: ["Hardly I had sat down when the phone rang.", "Hardly had I sat down when the phone rang.", "Hardly I sat down when the phone rang.", "Hardly had I sit down when the phone rang."], answer: 1 },
  { id: "c1-2", level: "C1", skill: "expressions", prompt: "\"Let's not beat around the bush\" significa:", options: ["Vamos direto ao ponto", "Vamos dar uma volta", "Vamos esconder o problema", "Vamos descansar um pouco"], answer: 0 },
  { id: "c1-3", level: "C1", skill: "interpretation", context: "— Great, another meeting that could have been an email.", prompt: "Qual é o tom da fala?", options: ["Entusiasmado", "Sarcástico", "Preocupado", "Neutro e formal"], answer: 1 },
  { id: "c2-1", level: "C2", skill: "vocabulary", prompt: "\"Ubiquitous\" significa:", options: ["Raro", "Onipresente", "Ambíguo", "Ultrapassado"], answer: 1 },
  { id: "c2-2", level: "C2", skill: "grammar", prompt: "Complete: \"Were it not for her help, we ___ the deadline.\"", options: ["would miss", "will have missed", "would have missed", "had missed"], answer: 2 },
  { id: "c2-3", level: "C2", skill: "interpretation", context: "— I'm not saying it's a bad idea. I'm just saying I've seen this movie before.", prompt: "O que a pessoa quer dizer com \"I've seen this movie before\"?", options: ["Que já assistiu ao filme", "Que já viu essa situação acontecer e sabe como termina", "Que o filme é antigo", "Que gosta de repetir filmes"], answer: 1 },
];

export function publicPlacementItems() {
  return PLACEMENT_ITEMS.map((item) => {
    const rest: Omit<typeof item, "answer"> & { answer?: number } = { ...item };
    delete rest.answer;
    return rest as Omit<typeof item, "answer">;
  });
}

/**
 * Pontuação: o nível é o mais alto em que o aluno acertou ≥ 2 de 3,
 * desde que os níveis anteriores tenham ≥ 50% de acerto (evita chute).
 */
export function scorePlacement(answers: Record<string, number>) {
  const perLevel = CEFR_LEVELS.map((level) => {
    const items = PLACEMENT_ITEMS.filter((i) => i.level === level);
    const correct = items.filter((i) => answers[i.id] === i.answer).length;
    return { level, correct, total: items.length };
  });
  let result: Cefr = "A1";
  for (const row of perLevel) {
    if (row.correct >= 2) result = row.level;
    else if (row.correct / row.total < 0.5) break;
  }
  const totalCorrect = perLevel.reduce((a, r) => a + r.correct, 0);
  return { level: result, totalCorrect, total: PLACEMENT_ITEMS.length, perLevel };
}
