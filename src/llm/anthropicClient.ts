import type { LLMConfig } from "@/types/schemas.js";
import Anthropic from "@anthropic-ai/sdk";
import type { LLMClient, LLMMessage, LLMResponse } from "./client.js";

export class AnthropicLLMClient implements LLMClient {
  private client: Anthropic;
  private config: LLMConfig;

  constructor(config: LLMConfig) {
    this.config = config;
    this.client = new Anthropic({
      apiKey: config.apiKey,
      timeout: config.timeout,
    });
  }

  async chat(messages: LLMMessage[]): Promise<LLMResponse> {
    try {
      const anthropicMessages = this.convertMessages(messages);
      const systemMessage = messages.find((m) => m.role === "system")?.content || "";

      const response = await this.client.messages.create({
        model: this.config.model,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
        system: systemMessage,
        messages: anthropicMessages,
      });

      const content = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === "text")
        .map((block) => block.text)
        .join("");

      if (!content) {
        throw new Error("No response content received from Anthropic");
      }

      return {
        content,
        tokens: response.usage.input_tokens + response.usage.output_tokens,
        model: response.model,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Anthropic request failed: ${error.message}`);
      }
      throw new Error("Unknown Anthropic error");
    }
  }

  async chatStream(messages: LLMMessage[], onChunk: (chunk: string) => void): Promise<LLMResponse> {
    try {
      const anthropicMessages = this.convertMessages(messages);
      const systemMessage = messages.find((m) => m.role === "system")?.content || "";

      const stream = await this.client.messages.create({
        model: this.config.model,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
        system: systemMessage,
        messages: anthropicMessages,
        stream: true,
      });

      let fullContent = "";
      let totalTokens = 0;
      let model = "";

      for await (const chunk of stream) {
        if (chunk.type === "content_block_delta" && chunk.delta.type === "text_delta") {
          const text = chunk.delta.text;
          fullContent += text;
          onChunk(text);
        } else if (chunk.type === "message_start") {
          model = chunk.message.model;
          totalTokens += chunk.message.usage.input_tokens;
        } else if (chunk.type === "message_delta") {
          totalTokens += chunk.usage?.output_tokens || 0;
        }
      }

      return {
        content: fullContent,
        tokens: totalTokens,
        model,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Anthropic streaming request failed: ${error.message}`);
      }
      throw new Error("Unknown Anthropic streaming error");
    }
  }

  private convertMessages(messages: LLMMessage[]): Anthropic.MessageParam[] {
    return messages
      .filter((m) => m.role !== "system")
      .map((msg) => ({
        role: msg.role === "assistant" ? "assistant" : "user",
        content: msg.content,
      }));
  }
}
