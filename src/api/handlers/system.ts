import type { LLMClient } from "@/llm/client.js";
import type { ToolRegistry } from "@/tools/registry.js";
import type { Context } from "koa";

const startTime = Date.now();

export const createSystemHandlers = (llmClient: LLMClient, toolRegistry: ToolRegistry) => ({
  async healthCheck(ctx: Context): Promise<void> {
    const uptime = Date.now() - startTime;

    const dependencies: Record<string, "healthy" | "unhealthy"> = {
      llm: "healthy",
      tools: "healthy",
    };

    try {
      await llmClient.chat([{ role: "user", content: "Health check" }]);
    } catch {
      dependencies.llm = "unhealthy";
    }

    try {
      const tools = toolRegistry.getEnabled();
      if (tools.length === 0) {
        dependencies.tools = "unhealthy";
      }
    } catch {
      dependencies.tools = "unhealthy";
    }

    const isHealthy = Object.values(dependencies).every((status) => status === "healthy");

    ctx.status = isHealthy ? 200 : 503;
    ctx.body = {
      status: isHealthy ? "healthy" : "unhealthy",
      timestamp: new Date(),
      version: process.env.npm_package_version || "1.0.0",
      uptime,
      dependencies,
    };
  },

  async getVersion(ctx: Context): Promise<void> {
    ctx.status = 200;
    ctx.body = {
      name: "nexus-ai",
      version: process.env.npm_package_version || "1.0.0",
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      timestamp: new Date().toISOString(),
    };
  },

  async getStatus(ctx: Context): Promise<void> {
    const uptime = Date.now() - startTime;
    const memoryUsage = process.memoryUsage();

    ctx.status = 200;
    ctx.body = {
      status: "running",
      uptime,
      memory: {
        rss: memoryUsage.rss,
        heapTotal: memoryUsage.heapTotal,
        heapUsed: memoryUsage.heapUsed,
        external: memoryUsage.external,
      },
      cpu: process.cpuUsage(),
      pid: process.pid,
      timestamp: new Date().toISOString(),
    };
  },
});
