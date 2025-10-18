import type { LLMClient, LLMMessage } from "@/llm/client.js";
import { SYSTEM_PROMPTS, TOOL_USAGE_PROMPT } from "@/llm/prompts.js";
import type { ToolRegistry, ToolResult } from "@/tools/registry.js";
import type { AgentResult, AgentStep, AgentType } from "@/types/schemas.js";
import { nanoid } from "nanoid";
import pTimeout from "p-timeout";

export interface AgentContext {
  prompt: string;
  sessionId: string;
  maxIterations?: number;
  timeout?: number;
}

export abstract class BaseAgent {
  protected agentId: string;
  protected type: AgentType;
  protected llmClient: LLMClient;
  protected toolRegistry: ToolRegistry;
  protected steps: AgentStep[] = [];
  protected totalTokens = 0;

  constructor(type: AgentType, llmClient: LLMClient, toolRegistry: ToolRegistry) {
    this.agentId = nanoid();
    this.type = type;
    this.llmClient = llmClient;
    this.toolRegistry = toolRegistry;
  }

  abstract execute(context: AgentContext): Promise<AgentResult>;

  protected addStep(
    type: AgentStep["type"],
    content: string,
    metadata?: Record<string, unknown>
  ): void {
    this.steps.push({
      stepId: nanoid(),
      type,
      content,
      timestamp: new Date(),
      metadata,
    });
  }

  protected async callLLM(messages: LLMMessage[]): Promise<string> {
    const response = await this.llmClient.chat(messages);
    this.totalTokens += response.tokens;
    return response.content;
  }

  protected async useTool(name: string, parameters: Record<string, unknown>): Promise<ToolResult> {
    const result = await this.toolRegistry.execute(name, parameters);
    this.addStep("action", `Used tool: ${name}`, { parameters, result });
    return result;
  }

  protected parseToolCall(content: string): { tool: string; params: Record<string, unknown> } | null {
    const toolMatch = content.match(/Tool:\s*(\w+)\s*({.*})/);
    if (!toolMatch?.[1]) return null;

    try {
      return { 
        tool: toolMatch[1], 
        params: JSON.parse(toolMatch[2] || "{}") 
      };
    } catch {
      return null;
    }
  }

  protected createErrorResult(startTime: number, error: unknown): AgentResult {
    return {
      agentId: this.agentId,
      type: this.type,
      status: "failed",
      output: "",
      toolsUsed: [],
      steps: this.steps,
      tokens: this.totalTokens,
      executionTimeMs: Date.now() - startTime,
      error: error instanceof Error ? error.message : "Execution failed",
    };
  }

  protected createSuccessResult(startTime: number, output: string, toolsUsed: string[]): AgentResult {
    return {
      agentId: this.agentId,
      type: this.type,
      status: "completed",
      output,
      toolsUsed,
      steps: this.steps,
      tokens: this.totalTokens,
      executionTimeMs: Date.now() - startTime,
    };
  }
}

export class ReactAgent extends BaseAgent {
  async execute(context: AgentContext): Promise<AgentResult> {
    const startTime = Date.now();
    const maxIterations = context.maxIterations || 10;
    const timeout = context.timeout || 120000;

    try {
      return await pTimeout(this.executeInternal(context, maxIterations), {
        milliseconds: timeout,
      });
    } catch (error) {
      return this.createErrorResult(startTime, error);
    }
  }

  private async executeInternal(
    context: AgentContext,
    maxIterations: number
  ): Promise<AgentResult> {
    const startTime = Date.now();
    let output = "";
    const toolsUsed: string[] = [];

    const systemMessage = `${SYSTEM_PROMPTS.react}\n\n${TOOL_USAGE_PROMPT}`;
    const messages: LLMMessage[] = [
      { role: "system", content: systemMessage },
      { role: "user", content: context.prompt },
    ];

    for (let i = 0; i < maxIterations; i++) {
      this.addStep("thought", `Iteration ${i + 1}`, { iteration: i + 1 });

      const response = await this.callLLM(messages);
      this.addStep("thought", response);

      if (response.includes("Final Answer:")) {
        output = response;
        break;
      }

      const toolCall = this.parseToolCall(response);
      if (toolCall) {
        const toolResult = await this.useTool(toolCall.tool, toolCall.params);

        if (!toolsUsed.includes(toolCall.tool)) {
          toolsUsed.push(toolCall.tool);
        }

        const observation = toolResult.success
          ? `Tool result: ${JSON.stringify(toolResult.result)}`
          : `Tool error: ${toolResult.error}`;

        this.addStep("observation", observation);
        messages.push(
          { role: "assistant", content: response },
          { role: "user", content: `Observation: ${observation}` }
        );
      } else {
        messages.push({ role: "assistant", content: response });
      }
    }

    return this.createSuccessResult(startTime, output, toolsUsed);
  }
}

export class PlannerAgent extends BaseAgent {
  async execute(context: AgentContext): Promise<AgentResult> {
    const startTime = Date.now();
    const timeout = context.timeout || 120000;

    try {
      return await pTimeout(this.executeInternal(context), { milliseconds: timeout });
    } catch (error) {
      return this.createErrorResult(startTime, error);
    }
  }

  private async executeInternal(context: AgentContext): Promise<AgentResult> {
    const startTime = Date.now();
    const toolsUsed: string[] = [];

    const systemMessage = `${SYSTEM_PROMPTS.planner}\n\n${TOOL_USAGE_PROMPT}`;

    this.addStep("thought", "Creating execution plan");
    const planResponse = await this.callLLM([
      { role: "system", content: systemMessage },
      { role: "user", content: `Create a detailed plan for: ${context.prompt}` },
    ]);

    this.addStep("thought", `Plan created: ${planResponse}`);

    this.addStep("thought", "Executing plan");
    const executionResponse = await this.callLLM([
      { role: "system", content: systemMessage },
      { role: "user", content: context.prompt },
      { role: "assistant", content: planResponse },
      { role: "user", content: "Now execute this plan step by step." },
    ]);

    const toolCalls = this.extractToolCalls(executionResponse);
    for (const toolCall of toolCalls) {
      await this.useTool(toolCall.tool, toolCall.params);
      if (!toolsUsed.includes(toolCall.tool)) {
        toolsUsed.push(toolCall.tool);
      }
    }

    return this.createSuccessResult(startTime, executionResponse, toolsUsed);
  }

  private extractToolCalls(
    content: string
  ): Array<{ tool: string; params: Record<string, unknown> }> {
    const toolCalls: Array<{ tool: string; params: Record<string, unknown> }> = [];
    const lines = content.split("\n");

    for (const line of lines) {
      const toolCall = this.parseToolCall(line);
      if (toolCall) {
        toolCalls.push(toolCall);
      }
    }

    return toolCalls;
  }
}

export class ReflexionAgent extends BaseAgent {
  async execute(context: AgentContext): Promise<AgentResult> {
    const startTime = Date.now();
    const maxReflections = 3;
    const timeout = context.timeout || 120000;

    try {
      return await pTimeout(this.executeInternal(context, maxReflections), {
        milliseconds: timeout,
      });
    } catch (error) {
      return this.createErrorResult(startTime, error);
    }
  }

  private async executeInternal(
    context: AgentContext,
    maxReflections: number
  ): Promise<AgentResult> {
    const startTime = Date.now();
    const toolsUsed: string[] = [];
    let currentResponse = "";

    const systemMessage = `${SYSTEM_PROMPTS.reflexion}\n\n${TOOL_USAGE_PROMPT}`;

    for (let i = 0; i < maxReflections; i++) {
      this.addStep("thought", `Reflection cycle ${i + 1}`, { cycle: i + 1 });

      const messages: LLMMessage[] = [
        { role: "system", content: systemMessage },
        { role: "user", content: context.prompt },
      ];
      if (currentResponse) {
        messages.push({ role: "assistant", content: currentResponse });
      }
      const response = await this.callLLM(messages);

      this.addStep("reflection", response);
      currentResponse = response;

      const toolCalls = this.extractToolCalls(response);
      for (const toolCall of toolCalls) {
        await this.useTool(toolCall.tool, toolCall.params);
        if (!toolsUsed.includes(toolCall.tool)) {
          toolsUsed.push(toolCall.tool);
        }
      }

      if (response.includes("Final Response:") || i === maxReflections - 1) {
        break;
      }
    }

    return this.createSuccessResult(startTime, currentResponse, toolsUsed);
  }

  private extractToolCalls(
    content: string
  ): Array<{ tool: string; params: Record<string, unknown> }> {
    const toolCalls: Array<{ tool: string; params: Record<string, unknown> }> = [];
    const lines = content.split("\n");

    for (const line of lines) {
      const toolCall = this.parseToolCall(line);
      if (toolCall) {
        toolCalls.push(toolCall);
      }
    }

    return toolCalls;
  }

}
