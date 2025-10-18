import type { LLMConfig } from "@/types/schemas.js";
import OpenAI from "openai";
import type { LLMClient, LLMMessage, LLMResponse } from "./client.js";

export class OpenAILLMClient implements LLMClient {
  private client: OpenAI;
  private config: LLMConfig;

  constructor(config: LLMConfig) {
    this.config = config;
    this.client = new OpenAI({
      apiKey: config.apiKey,
      timeout: config.timeout,
    });
  }

  async chat(messages: LLMMessage[]): Promise<LLMResponse> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        messages,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
      });

      const choice = response.choices[0];
      if (!choice?.message?.content) {
        throw new Error("No response content received from LLM");
      }

      return {
        content: choice.message.content,
        tokens: response.usage?.total_tokens || 0,
        model: response.model,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`LLM request failed: ${error.message}`);
      }
      throw new Error("Unknown LLM error");
    }
  }

  async chatStream(messages: LLMMessage[], onChunk: (chunk: string) => void): Promise<LLMResponse> {
    try {
      const stream = await this.client.chat.completions.create({
        model: this.config.model,
        messages,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
        stream: true,
      });

      let fullContent = "";
      let totalTokens = 0;
      let model = "";

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;
        if (delta?.content) {
          fullContent += delta.content;
          onChunk(delta.content);
        }
        if (chunk.model) {
          model = chunk.model;
        }
        if (chunk.usage?.total_tokens) {
          totalTokens = chunk.usage.total_tokens;
        }
      }

      // Estimate tokens if not provided
      if (totalTokens === 0) {
        totalTokens = Math.ceil(fullContent.length / 4);
      }

      return {
        content: fullContent,
        tokens: totalTokens,
        model,
      };
    } catch (error) {
      throw new Error(`LLM streaming failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}