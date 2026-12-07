import "server-only";
import type { z } from "zod";
import type { AIProvider, AIUsage } from "./types";
import { SKILLS, type Skill } from "@/lib/adaptive";

/**
 * Provedor SIMULADO — somente para desenvolvimento e testes automatizados.
 * Não usa IA: monta exercícios a partir das falas da transcrição de forma
 * determinística. Fica bloqueado em produção (ver ./index.ts) e todo conteúdo
 * gerado é marcado como "[modo de teste]".
 */
export class MockProvider implements AIProvider {
  readonly name = "mock";

  async generateObject<S extends z.ZodType>(args: { feature: string; model: string; prompt: string; schema: S }) {
    const usage: AIUsage = { provider: this.name, model: "mock", inputTokens: Math.ceil(args.prompt.length / 4), outputTokens: 300, cacheReadTokens: 0, latencyMs: 5 };
    let data: unknown;
    if (args.feature === "questions") data = mockQuestions(args.prompt);
    else if (args.feature === "dictionary") data = mockDictionary(args.prompt);
    else throw new Error("feature não suportada no mock");
    return { data: args.schema.parse(data) as z.infer<S>, usage };
  }

  async streamChat(args: { messages: { role: string; content: string }[]; onText: (d: string) => void }) {
    const last = args.messages[args.messages.length - 1]?.content ?? "";
    const text = `[modo de teste] Você escreveu: "${last.slice(0, 200)}". Com a chave da IA configurada, aqui viria a resposta do professor.`;
    for (const part of text.match(/.{1,24}/g) ?? []) args.onText(part);
    return { text, usage: { provider: this.name, model: "mock", inputTokens: 50, outputTokens: 40, cacheReadTokens: 0, latencyMs: 5 } };
  }
}

function between(s: string, tag: string) {
  const m = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(s);
  return m ? m[1].trim() : "";
}

function mockQuestions(prompt: string) {
  const transcript = between(prompt, "transcript");
  const skills = (between(prompt, "skills_plan") || "listening,vocabulary,interpretation").split(",").map((s) => s.trim()).filter((s): s is Skill => (SKILLS as readonly string[]).includes(s));
  const lines = transcript.split("\n").map((l) => {
    const m = /^\[(\d+):(\d{2})(?::(\d{2}))?\]\s*(.*)$/.exec(l.trim());
    if (!m) return null;
    const secs = m[3] ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
    return { t: secs, text: m[4] };
  }).filter((x): x is { t: number; text: string } => !!x && x.text.split(" ").length >= 3);
  const distractors = ["I'll call you tomorrow.", "We should leave right now.", "That's not what I meant.", "Nobody told me about it."];
  const questions = skills.map((skill, i) => {
    const line = lines[(i * 3) % Math.max(1, lines.length)] ?? { t: 0, text: "Hello there." };
    const opts = [line.text, ...distractors.filter((d) => d !== line.text).slice(0, 3)];
    const correct = i % 4;
    [opts[0], opts[correct]] = [opts[correct], opts[0]];
    return {
      skill,
      prompt: `[modo de teste] Qual destas falas aparece no trecho (${skill})?`,
      quote: null,
      quote_time_seconds: line.t,
      options: opts,
      correct_index: correct,
      explanation_pt: `[modo de teste] A fala correta é "${line.text}". Configure a IA para receber explicações reais.`,
      structure_note: null,
      examples: [{ en: line.text, pt: "(tradução disponível com a IA ativada)" }],
    };
  });
  return { questions };
}

function mockDictionary(prompt: string) {
  const term = between(prompt, "term") || "word";
  return {
    term, lemma: term.toLowerCase(), part_of_speech: "—",
    translation: "[modo de teste] tradução indisponível sem IA",
    context_meaning: "Configure ANTHROPIC_API_KEY para ver o significado no contexto.",
    pronunciation_ipa: "", pronunciation_tip_pt: "", example_en: `This is "${term}".`, example_pt: `Isto é "${term}".`, usage_note: null,
  };
}
