import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { AIError, type AIProvider, type AIUsage } from "./types";

const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** Provedor Anthropic (Claude). A chave fica apenas no servidor. */
export class AnthropicProvider implements AIProvider {
  readonly name = "anthropic";
  private client: Anthropic;
  private useFallbacks: boolean;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey, maxRetries: 2, timeout: 90_000 });
    // Fallback no servidor da Anthropic quando um pedido é recusado por classificadores de segurança.
    this.useFallbacks = process.env.AI_FALLBACKS !== "off";
  }

  private extras() {
    return this.useFallbacks ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {};
  }

  async generateObject<S extends z.ZodType>(args: {
    model: string; system: string; prompt: string; schema: S; maxTokens: number; effort?: "low" | "medium" | "high";
  }) {
    const started = Date.now();
    let res;
    try {
      res = await this.client.beta.messages.parse({
        model: args.model,
        max_tokens: args.maxTokens,
        system: [{ type: "text", text: args.system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: args.prompt }],
        output_config: { format: betaZodOutputFormat(args.schema), effort: args.effort ?? "medium" },
        ...this.extras(),
      });
    } catch (e) {
      throw mapError(e);
    }
    if (res.stop_reason === "refusal") throw new AIError("A IA recusou este conteúdo.", "refusal");
    if (res.stop_reason === "max_tokens") throw new AIError("Resposta da IA cortada (limite de tokens).", "invalid_output");
    const usage: AIUsage = {
      provider: this.name,
      model: res.model,
      inputTokens: res.usage.input_tokens + (res.usage.cache_creation_input_tokens ?? 0),
      outputTokens: res.usage.output_tokens,
      cacheReadTokens: res.usage.cache_read_input_tokens ?? 0,
      latencyMs: Date.now() - started,
    };
    if (!res.parsed_output) throw Object.assign(new AIError("Resposta da IA fora do formato esperado.", "invalid_output"), { usage });
    return { data: res.parsed_output as z.infer<S>, usage };
  }

  async streamChat(args: {
    model: string; system: string; messages: { role: "user" | "assistant"; content: string }[]; maxTokens: number;
    effort?: "low" | "medium" | "high"; onText: (d: string) => void;
  }) {
    const started = Date.now();
    try {
      const stream = this.client.beta.messages.stream({
        model: args.model,
        max_tokens: args.maxTokens,
        system: [{ type: "text", text: args.system, cache_control: { type: "ephemeral" } }],
        messages: args.messages,
        output_config: { effort: args.effort ?? "low" },
        ...this.extras(),
      });
      let text = "";
      stream.on("text", (delta) => {
        text += delta;
        args.onText(delta);
      });
      const final = await stream.finalMessage();
      if (final.stop_reason === "refusal" && !text) throw new AIError("A IA não pode responder a essa mensagem.", "refusal");
      return {
        text,
        usage: {
          provider: this.name,
          model: final.model,
          inputTokens: final.usage.input_tokens + (final.usage.cache_creation_input_tokens ?? 0),
          outputTokens: final.usage.output_tokens,
          cacheReadTokens: final.usage.cache_read_input_tokens ?? 0,
          latencyMs: Date.now() - started,
        },
      };
    } catch (e) {
      throw mapError(e);
    }
  }
}

function mapError(e: unknown): Error {
  if (e instanceof AIError) return e;
  if (e instanceof Anthropic.AuthenticationError) return new AIError("Chave da Anthropic inválida. Verifique ANTHROPIC_API_KEY.", "config");
  if (e instanceof Anthropic.RateLimitError) return new AIError("A IA está sobrecarregada. Tente de novo em instantes.", "unavailable");
  if (e instanceof Anthropic.APIConnectionError) return new AIError("Sem conexão com o serviço de IA.", "unavailable");
  if (e instanceof Anthropic.APIError) return new AIError(`Erro do serviço de IA (${e.status ?? "?"}).`, "unavailable");
  return e instanceof Error ? e : new Error(String(e));
}
