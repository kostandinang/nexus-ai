import type { LLMClient } from "@/llm/client.js";
import { INTENT_DETECTION_PROMPT } from "@/llm/prompts.js";
import type { ToolRegistry } from "@/tools/registry.js";
import type { AgentResult, Intent, PipelineConfig } from "@/types/schemas.js";

export interface PipelineContext {
  prompt: string;
  intent?: Intent;
  agents?: AgentResult[];
  llmClient: LLMClient;
  toolRegistry: ToolRegistry;
  sessionId: string;
  config: PipelineConfig;
}

export interface PipelineStep {
  name: string;
  execute(context: PipelineContext): Promise<void>;
}

export class IntentDetectionStep implements PipelineStep {
  name = "intent_detection";

  async execute(context: PipelineContext): Promise<void> {
    const prompt = INTENT_DETECTION_PROMPT.replace("{prompt}", context.prompt);
    const response = await context.llmClient.chat([{ role: "system", content: prompt }]);

    try {
      const intentData = JSON.parse(response.content);
      context.intent = {
        description: intentData.description || "Task analysis",
        requiredTools: intentData.requiredTools || [],
        complexity: intentData.complexity || "simple",
        suggestedAgentCount: Math.min(intentData.suggestedAgentCount || 1, 3),
      };
    } catch {
      // Fallback for parsing failures
      context.intent = {
        description: "General task",
        requiredTools: [],
        complexity: "simple",
        suggestedAgentCount: 1,
      };
    }
  }
}

export class AgentSelectionStep implements PipelineStep {
  name = "agent_selection";

  async execute(context: PipelineContext): Promise<void> {
    if (!context.intent) return;

    const maxAgents = (context.config.stepConfig?.maxAgents as number) || 3;
    const agentCount = Math.min(context.intent.suggestedAgentCount, maxAgents);

    context.agents = Array.from({ length: agentCount }, (_, i) => ({
      agentId: `agent-${i + 1}`,
      type: "react" as const,
      status: "pending" as const,
      output: "",
      toolsUsed: [],
      steps: [],
      tokens: 0,
      executionTimeMs: 0,
    }));
  }
}

export class ParallelExecutionStep implements PipelineStep {
  name = "parallel_execution";

  async execute(context: PipelineContext): Promise<void> {
    if (!context.agents) return;

    await Promise.all(
      context.agents.map(async (agent) => {
        agent.status = "running";
        const startTime = Date.now();

        try {
          const response = await context.llmClient.chat([
            { role: "system", content: "You are a helpful AI agent." },
            { role: "user", content: context.prompt },
          ]);

          agent.output = response.content;
          agent.tokens = response.tokens;
          agent.status = "completed";
        } catch (error) {
          agent.status = "failed";
          agent.error = error instanceof Error ? error.message : "Execution failed";
        } finally {
          agent.executionTimeMs = Date.now() - startTime;
        }
      })
    );
  }
}

export class ResultAggregationStep implements PipelineStep {
  name = "result_aggregation";

  async execute(context: PipelineContext): Promise<void> {
    if (!context.agents) return;

    const completedAgents = context.agents.filter((agent) => agent.status === "completed");
    if (completedAgents.length <= 1) return; // Skip aggregation for single responses

    const combinedOutput = completedAgents
      .map((agent) => agent.output)
      .filter(Boolean)
      .join("\n\n---\n\n");

    if (!combinedOutput) return;

    try {
      const response = await context.llmClient.chat([
        { role: "system", content: "Synthesize multiple responses into a coherent answer." },
        { role: "user", content: `Combine these responses:\n\n${combinedOutput}` },
      ]);

      context.agents.push({
        agentId: "aggregator",
        type: "react",
        status: "completed",
        output: response.content,
        toolsUsed: [],
        steps: [],
        tokens: response.tokens,
        executionTimeMs: 0,
      });
    } catch (error) {
      console.warn("Aggregation failed:", error);
    }
  }
}

export class Pipeline {
  private steps = new Map<string, PipelineStep>();

  constructor() {
    this.registerDefaultSteps();
  }

  private registerDefaultSteps(): void {
    this.register(new IntentDetectionStep());
    this.register(new AgentSelectionStep());
    this.register(new ParallelExecutionStep());
    this.register(new ResultAggregationStep());
  }

  register(step: PipelineStep): void {
    this.steps.set(step.name, step);
  }

  async execute(context: PipelineContext): Promise<void> {
    const enabledSteps = context.config.enabledSteps || [
      "intent_detection",
      "agent_selection",
      "parallel_execution",
      "result_aggregation",
    ];

    for (const stepName of enabledSteps) {
      const step = this.steps.get(stepName);
      if (step) {
        await step.execute(context);
      }
    }
  }
}
