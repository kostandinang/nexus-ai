import type { Orchestrator } from "@/agents/orchestrator.js";
import type { LLMClient } from "@/llm/client.js";
import type { ToolRegistry } from "@/tools/registry.js";
import { OrchestrateRequestSchema, ToolSchema } from "@/types/schemas.js";
import Router from "@koa/router";
import { createAgentHandlers } from "./handlers/agents.js";
import { createOrchestrationHandlers } from "./handlers/orchestration.js";
import { createSystemHandlers } from "./handlers/system.js";
import { validateRequest } from "./middleware/index.js";

export const createRouter = (
  orchestrator: Orchestrator,
  llmClient: LLMClient,
  toolRegistry: ToolRegistry
): Router => {
  const router = new Router({ prefix: "/api/v1" });

  const orchestrationHandlers = createOrchestrationHandlers(orchestrator);
  const agentHandlers = createAgentHandlers(toolRegistry);
  const systemHandlers = createSystemHandlers(llmClient, toolRegistry);

  router.post(
    "/orchestrate",
    validateRequest(OrchestrateRequestSchema),
    orchestrationHandlers.orchestrate
  );

  router.get("/sessions", orchestrationHandlers.listSessions);
  router.get("/sessions/:id", orchestrationHandlers.getSession);
  router.delete("/sessions/:id", orchestrationHandlers.cancelSession);

  router.get("/agents/types", agentHandlers.getAgentTypes);

  router.get("/tools", agentHandlers.getTools);
  router.post("/tools/register", validateRequest(ToolSchema), agentHandlers.registerTool);
  router.post("/tools/:toolName/execute", agentHandlers.executeTool);

  router.get("/metrics", orchestrationHandlers.getMetrics);

  router.get("/health", systemHandlers.healthCheck);
  router.get("/version", systemHandlers.getVersion);
  router.get("/status", systemHandlers.getStatus);

  return router;
};
