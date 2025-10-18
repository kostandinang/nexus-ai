import type { Config } from "@/config/config.js";
import { createLLMConfigForProvider } from "@/config/config.js";
import type { LLMClient } from "@/llm/client.js";
import { createLLMClient } from "@/llm/client.js";
import { Pipeline, type PipelineContext } from "@/pipeline/pipeline.js";
import type { ToolRegistry } from "@/tools/registry.js";
import type {
  AgentType,
  OrchestrateRequest,
  OrchestrateResponse,
  Session,
} from "@/types/schemas.js";
import { nanoid } from "nanoid";
import pLimit from "p-limit";
import { type AgentContext, PlannerAgent, ReactAgent, ReflexionAgent } from "./agent.js";

export interface OrchestratorConfig {
  maxConcurrentSessions: number;
  maxParallelAgents: number;
  defaultTimeout: number;
  baseConfig: Config;
}

export class Orchestrator {
  private sessions = new Map<string, Session>();
  private defaultLlmClient: LLMClient;
  private toolRegistry: ToolRegistry;
  private pipeline: Pipeline;
  private config: OrchestratorConfig;
  private concurrencyLimit: ReturnType<typeof pLimit>;

  constructor(llmClient: LLMClient, toolRegistry: ToolRegistry, config: OrchestratorConfig) {
    this.defaultLlmClient = llmClient;
    this.toolRegistry = toolRegistry;
    this.pipeline = new Pipeline();
    this.config = config;
    this.concurrencyLimit = pLimit(config.maxParallelAgents);
  }

  async orchestrate(request: OrchestrateRequest): Promise<OrchestrateResponse> {
    const sessionId = nanoid();
    const startTime = Date.now();

    const session: Session = {
      id: sessionId,
      status: "pending",
      request,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.sessions.set(sessionId, session);

    try {
      session.status = "running";
      session.updatedAt = new Date();

      const llmClient = request.llmProvider
        ? createLLMClient(createLLMConfigForProvider(request.llmProvider, this.config.baseConfig))
        : this.defaultLlmClient;

      const context: PipelineContext = {
        prompt: request.prompt,
        llmClient,
        toolRegistry: this.toolRegistry,
        sessionId,
        config: request.pipelineConfig || { parallelExec: true },
      };

      await this.pipeline.execute(context);

      if (!context.intent || !context.agents) {
        throw new Error("Pipeline failed to generate intent or agents");
      }

      const totalTokens = context.agents.reduce((sum, agent) => sum + agent.tokens, 0);
      const executionTime = Date.now() - startTime;

      const response: OrchestrateResponse = {
        sessionId,
        status: "completed",
        detectedIntent: context.intent,
        agents: context.agents,
        executionTimeMs: executionTime,
        totalTokens,
        createdAt: session.createdAt,
        completedAt: new Date(),
      };

      session.response = response;
      session.status = "completed";
      session.updatedAt = new Date();

      return response;
    } catch (error) {
      session.status = "failed";
      session.updatedAt = new Date();

      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      const response: OrchestrateResponse = {
        sessionId,
        status: "failed",
        detectedIntent: {
          description: "Error occurred during orchestration",
          requiredTools: [],
          complexity: "simple",
          suggestedAgentCount: 0,
        },
        agents: [],
        executionTimeMs: Date.now() - startTime,
        totalTokens: 0,
        createdAt: session.createdAt,
      };

      session.response = response;
      throw new Error(`Orchestration failed: ${errorMessage}`);
    }
  }

  async executeAgentsInParallel(
    agents: Array<{ type: AgentType }>,
    context: AgentContext,
    llmClient?: LLMClient
  ): Promise<Awaited<ReturnType<ReactAgent["execute"]>>[]> {
    const clientToUse = llmClient || this.defaultLlmClient;
    const agentPromises = agents.map(({ type }) =>
      this.concurrencyLimit(async () => {
        const agent = this.createAgent(type, clientToUse);
        return await agent.execute(context);
      })
    );

    return await Promise.all(agentPromises);
  }

  private createAgent(type: AgentType, llmClient?: LLMClient) {
    const clientToUse = llmClient || this.defaultLlmClient;
    switch (type) {
      case "react":
        return new ReactAgent(type, clientToUse, this.toolRegistry);
      case "planner":
        return new PlannerAgent(type, clientToUse, this.toolRegistry);
      case "reflexion":
        return new ReflexionAgent(type, clientToUse, this.toolRegistry);
      default:
        throw new Error(`Unknown agent type: ${type}`);
    }
  }

  getSession(sessionId: string): Session | undefined {
    return this.sessions.get(sessionId);
  }

  cancelSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) return false;

    if (session.status === "running") {
      session.status = "cancelled";
      session.updatedAt = new Date();
      return true;
    }

    return false;
  }

  getActiveSessions(): Session[] {
    return Array.from(this.sessions.values()).filter((session) => session.status === "running");
  }

  getAllSessions(): Session[] {
    return Array.from(this.sessions.values());
  }

  getSessionStats() {
    const sessions = this.getAllSessions();
    const completed = sessions.filter((s) => s.status === "completed");
    const failed = sessions.filter((s) => s.status === "failed");
    const active = sessions.filter((s) => s.status === "running");

    const avgExecutionTime =
      completed.length > 0
        ? completed.reduce((sum, s) => sum + (s.response?.executionTimeMs || 0), 0) /
          completed.length
        : 0;

    const totalTokens = completed.reduce((sum, s) => sum + (s.response?.totalTokens || 0), 0);

    return {
      totalSessions: sessions.length,
      activeSessions: active.length,
      completedSessions: completed.length,
      failedSessions: failed.length,
      averageExecutionTime: avgExecutionTime,
      totalTokensUsed: totalTokens,
      timestamp: new Date(),
    };
  }

  cleanup(maxAge: number = 24 * 60 * 60 * 1000): void {
    const cutoff = Date.now() - maxAge;

    for (const [sessionId, session] of this.sessions) {
      if (
        session.createdAt.getTime() < cutoff &&
        !["running", "pending"].includes(session.status)
      ) {
        this.sessions.delete(sessionId);
      }
    }
  }
}
