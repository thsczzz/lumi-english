import type { z } from "zod";

export type AIFeature = "questions" | "dictionary" | "chat";

export type AIUsage = {
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  latencyMs: number;
};

export type ChatTurn = { role: "user" | "assistant"; content: string };

/**
 * Contrato que qualquer provedor de IA precisa cumprir.
 * Para trocar de provedor, implemente esta interface em um novo arquivo
 * e registre em ./index.ts. O resto do app não muda.
 */
export interface AIProvider {
  readonly name: string;
  generateObject<S extends z.ZodType>(args: {
    feature: AIFeature;
    model: string;
    system: string;
    prompt: string;
    schema: S;
    maxTokens: number;
    effort?: "low" | "medium" | "high";
  }): Promise<{ data: z.infer<S>; usage: AIUsage }>;

  streamChat(args: {
    model: string;
    system: string;
    messages: ChatTurn[];
    maxTokens: number;
    effort?: "low" | "medium" | "high";
    onText: (delta: string) => void;
  }): Promise<{ text: string; usage: AIUsage }>;
}

export class AIError extends Error {
  constructor(message: string, public kind: "refusal" | "invalid_output" | "unavailable" | "config" | "budget") {
    super(message);
  }
}
