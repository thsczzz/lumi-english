/**
 * Falsos amigos (falsos cognatos): palavras que parecem português mas significam
 * outra coisa. É o erro mais comum de quem fala português, por isso o Lumi marca
 * essas palavras em qualquer legenda, mesmo sem glossário cadastrado pelo admin.
 */
export type FalseFriend = {
  /** Formas que aparecem na legenda (a primeira é a principal). */
  terms: string[];
  /** O que significa de verdade. */
  meaning: string;
  /** A palavra em português que engana. */
  looksLike: string;
  /** Como dizer o "falso" em inglês. */
  insteadSay: string;
  pos: string;
  example_en: string;
  example_pt: string;
};

export const FALSE_FRIENDS: FalseFriend[] = [
  { terms: ["actually"], meaning: "na verdade, na realidade", looksLike: "atualmente", insteadSay: "currently / nowadays", pos: "advérbio", example_en: "Actually, I don't like coffee.", example_pt: "Na verdade, eu não gosto de café." },
  { terms: ["pretend", "pretends", "pretended", "pretending"], meaning: "fingir", looksLike: "pretender", insteadSay: "intend / plan to", pos: "verbo", example_en: "Stop pretending you're asleep.", example_pt: "Para de fingir que está dormindo." },
  { terms: ["push", "pushed", "pushing"], meaning: "empurrar", looksLike: "puxar", insteadSay: "pull", pos: "verbo", example_en: "Push the door, don't pull it.", example_pt: "Empurre a porta, não puxe." },
  { terms: ["parents"], meaning: "pais (pai e mãe)", looksLike: "parentes", insteadSay: "relatives", pos: "substantivo", example_en: "My parents live in Recife.", example_pt: "Meus pais moram em Recife." },
  { terms: ["library", "libraries"], meaning: "biblioteca", looksLike: "livraria", insteadSay: "bookstore", pos: "substantivo", example_en: "I study at the library.", example_pt: "Eu estudo na biblioteca." },
  { terms: ["college"], meaning: "faculdade", looksLike: "colégio", insteadSay: "school / high school", pos: "substantivo", example_en: "She's in college now.", example_pt: "Ela está na faculdade agora." },
  { terms: ["realize", "realized", "realise", "realised"], meaning: "perceber, se dar conta", looksLike: "realizar", insteadSay: "accomplish / carry out", pos: "verbo", example_en: "I realized I was wrong.", example_pt: "Eu percebi que estava errado." },
  { terms: ["exquisite"], meaning: "requintado, belíssimo", looksLike: "esquisito", insteadSay: "weird / strange", pos: "adjetivo", example_en: "What an exquisite dress.", example_pt: "Que vestido belíssimo." },
  { terms: ["sensible"], meaning: "sensato, de bom senso", looksLike: "sensível", insteadSay: "sensitive", pos: "adjetivo", example_en: "That's a sensible decision.", example_pt: "É uma decisão sensata." },
  { terms: ["eventually"], meaning: "no fim das contas, com o tempo", looksLike: "eventualmente", insteadSay: "occasionally", pos: "advérbio", example_en: "Eventually, he found a job.", example_pt: "Com o tempo, ele achou um emprego." },
  { terms: ["attend", "attended", "attending"], meaning: "frequentar, comparecer", looksLike: "atender", insteadSay: "answer (o telefone) / serve", pos: "verbo", example_en: "Did you attend the meeting?", example_pt: "Você foi à reunião?" },
  { terms: ["lunch"], meaning: "almoço", looksLike: "lanche", insteadSay: "snack", pos: "substantivo", example_en: "Let's have lunch together.", example_pt: "Vamos almoçar juntos." },
  { terms: ["costume", "costumes"], meaning: "fantasia (roupa)", looksLike: "costume", insteadSay: "habit / custom", pos: "substantivo", example_en: "Nice Halloween costume!", example_pt: "Que fantasia legal de Halloween!" },
  { terms: ["fabric"], meaning: "tecido", looksLike: "fábrica", insteadSay: "factory", pos: "substantivo", example_en: "This fabric is soft.", example_pt: "Esse tecido é macio." },
  { terms: ["novel", "novels"], meaning: "romance (livro)", looksLike: "novela", insteadSay: "soap opera", pos: "substantivo", example_en: "I'm reading a great novel.", example_pt: "Estou lendo um romance ótimo." },
  { terms: ["data"], meaning: "dados (informação)", looksLike: "data (dia)", insteadSay: "date", pos: "substantivo", example_en: "We need more data.", example_pt: "Precisamos de mais dados." },
  { terms: ["intend", "intends", "intended"], meaning: "pretender, ter a intenção", looksLike: "entender", insteadSay: "understand", pos: "verbo", example_en: "I intend to travel next year.", example_pt: "Pretendo viajar ano que vem." },
  { terms: ["assume", "assumed"], meaning: "supor, presumir", looksLike: "assumir (responsabilidade)", insteadSay: "take on / admit", pos: "verbo", example_en: "I assume you're tired.", example_pt: "Suponho que você esteja cansado." },
  { terms: ["discuss", "discussed", "discussing"], meaning: "conversar sobre, debater", looksLike: "discutir (brigar)", insteadSay: "argue", pos: "verbo", example_en: "Let's discuss the plan.", example_pt: "Vamos conversar sobre o plano." },
  { terms: ["argument", "arguments"], meaning: "discussão, briga", looksLike: "argumento", insteadSay: "point / reasoning", pos: "substantivo", example_en: "They had an argument.", example_pt: "Eles tiveram uma briga." },
  { terms: ["support", "supported"], meaning: "apoiar", looksLike: "suportar (aguentar)", insteadSay: "stand / put up with", pos: "verbo", example_en: "I'll always support you.", example_pt: "Eu sempre vou te apoiar." },
  { terms: ["prejudice"], meaning: "preconceito", looksLike: "prejuízo", insteadSay: "loss / damage", pos: "substantivo", example_en: "Fight prejudice.", example_pt: "Combata o preconceito." },
  { terms: ["notice", "noticed"], meaning: "perceber, notar", looksLike: "notícia", insteadSay: "news", pos: "verbo", example_en: "Did you notice that?", example_pt: "Você percebeu isso?" },
  { terms: ["mayor"], meaning: "prefeito", looksLike: "maior", insteadSay: "bigger / biggest", pos: "substantivo", example_en: "The mayor gave a speech.", example_pt: "O prefeito fez um discurso." },
  { terms: ["tax", "taxes"], meaning: "imposto", looksLike: "taxa", insteadSay: "fee / rate", pos: "substantivo", example_en: "I pay too much tax.", example_pt: "Eu pago imposto demais." },
  { terms: ["legend"], meaning: "lenda", looksLike: "legenda", insteadSay: "subtitles / caption", pos: "substantivo", example_en: "He's a football legend.", example_pt: "Ele é uma lenda do futebol." },
  { terms: ["casualty", "casualties"], meaning: "vítima (ferido ou morto)", looksLike: "casualidade", insteadSay: "chance / coincidence", pos: "substantivo", example_en: "There were no casualties.", example_pt: "Não houve vítimas." },
  { terms: ["appoint", "appointed"], meaning: "nomear (para um cargo)", looksLike: "apontar", insteadSay: "point", pos: "verbo", example_en: "She was appointed director.", example_pt: "Ela foi nomeada diretora." },
  { terms: ["comprehensive"], meaning: "abrangente, completo", looksLike: "compreensivo", insteadSay: "understanding", pos: "adjetivo", example_en: "A comprehensive guide.", example_pt: "Um guia completo." },
  { terms: ["enroll", "enrolled", "enrol"], meaning: "matricular-se, inscrever-se", looksLike: "enrolar", insteadSay: "stall / roll up", pos: "verbo", example_en: "I enrolled in a course.", example_pt: "Eu me matriculei num curso." },
  { terms: ["resume"], meaning: "retomar, continuar", looksLike: "resumir", insteadSay: "summarize", pos: "verbo", example_en: "Let's resume the movie.", example_pt: "Vamos continuar o filme." },
  { terms: ["sympathetic"], meaning: "solidário, compreensivo", looksLike: "simpático", insteadSay: "nice / friendly", pos: "adjetivo", example_en: "She was very sympathetic.", example_pt: "Ela foi muito compreensiva." },
  { terms: ["lecture", "lectures"], meaning: "palestra, aula expositiva", looksLike: "leitura", insteadSay: "reading", pos: "substantivo", example_en: "The lecture was boring.", example_pt: "A palestra foi chata." },
  { terms: ["agenda"], meaning: "pauta, lista de assuntos", looksLike: "agenda (caderno)", insteadSay: "planner / diary", pos: "substantivo", example_en: "What's on the agenda?", example_pt: "Qual é a pauta?" },
  { terms: ["cigar"], meaning: "charuto", looksLike: "cigarro", insteadSay: "cigarette", pos: "substantivo", example_en: "He lit a cigar.", example_pt: "Ele acendeu um charuto." },
  { terms: ["balcony"], meaning: "sacada, varanda", looksLike: "balcão", insteadSay: "counter", pos: "substantivo", example_en: "Let's sit on the balcony.", example_pt: "Vamos sentar na sacada." },
  { terms: ["retired"], meaning: "aposentado", looksLike: "retirado", insteadSay: "removed / taken out", pos: "adjetivo", example_en: "My dad is retired.", example_pt: "Meu pai é aposentado." },
  { terms: ["terrific"], meaning: "ótimo, incrível", looksLike: "terrível", insteadSay: "terrible", pos: "adjetivo", example_en: "You did a terrific job!", example_pt: "Você fez um trabalho incrível!" },
];

/** Entradas no formato do glossário do player (id estável, para as legendas). */
export function falseFriendEntries(exclude: string[] = []) {
  const skip = new Set(exclude.map((t) => t.trim().toLowerCase()));
  return FALSE_FRIENDS.flatMap((f) =>
    f.terms.filter((t) => !skip.has(t)).map((t) => ({
      id: `falso-amigo-${t}`,
      term: t,
      translation: f.meaning,
      context_meaning: `Cuidado: parece "${f.looksLike}", mas não é. Para dizer "${f.looksLike}" em inglês, use "${f.insteadSay}".`,
      part_of_speech: f.pos,
      pronunciation: "",
      example_en: f.example_en,
      example_pt: f.example_pt,
      false_friend: f.looksLike,
    })),
  );
}
