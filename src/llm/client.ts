import type { LLMConfig } from "@/types/schemas.js";
import { AnthropicLLMClient } from "./anthropicClient.js";
import { OpenAILLMClient } from "./openaiClient.js";

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMResponse {
  content: string;
  tokens: number;
  model: string;
}

export interface LLMClient {
  chat(messages: LLMMessage[]): Promise<LLMResponse>;
  chatStream(messages: LLMMessage[], onChunk: (chunk: string) => void): Promise<LLMResponse>;
}


export function createLLMClient(config: LLMConfig): LLMClient {
  switch (config.provider) {
    case "openai":
      return new OpenAILLMClient(config);
    case "anthropic":
      return new AnthropicLLMClient(config);
    default:
      throw new Error(`Unsupported LLM provider: ${config.provider}`);
  }
}
