import "server-only";
import { env } from "../env";
import { AnthropicProvider } from "./anthropic";
import { MockProvider } from "./mock";
import { AIError, type AIProvider } from "./types";

let provider: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (provider) return provider;
  const name = env.aiProvider;
  if (name === "mock") {
    if (env.isProd && process.env.ALLOW_MOCK_AI !== "true") {
      throw new AIError("AI_PROVIDER=mock não é permitido em produção.", "config");
    }
    provider = new MockProvider();
  } else if (name === "anthropic") {
    if (!env.anthropicKey) throw new AIError("ANTHROPIC_API_KEY não configurada. Veja o README.", "config");
    provider = new AnthropicProvider(env.anthropicKey);
  } else {
    throw new AIError(`Provedor de IA desconhecido: ${name}`, "config");
  }
  return provider;
}

export function isMockAI() {
  return env.aiProvider === "mock";
}
