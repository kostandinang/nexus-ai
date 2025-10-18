import type { Orchestrator } from "@/agents/orchestrator.js";
import type { Context } from "koa";

export const createOrchestrationHandlers = (orchestrator: Orchestrator) => ({
  async orchestrate(ctx: Context): Promise<void> {
    const request = ctx.state.validatedData;

    try {
      const response = await orchestrator.orchestrate(request);
      ctx.status = 200;
      ctx.body = response;
    } catch (error) {
      ctx.status = 500;
      ctx.body = {
        error: error instanceof Error ? error.message : "Orchestration failed",
      };
    }
  },

  async getSession(ctx: Context): Promise<void> {
    const { id } = ctx.params;

    if (!id) {
      ctx.status = 400;
      ctx.body = { error: "Session ID is required" };
      return;
    }

    const session = orchestrator.getSession(id);

    if (!session) {
      ctx.status = 404;
      ctx.body = { error: `Session ${id} not found` };
      return;
    }

    ctx.status = 200;
    ctx.body = session;
  },

  async cancelSession(ctx: Context): Promise<void> {
    const { id } = ctx.params;

    if (!id) {
      ctx.status = 400;
      ctx.body = { error: "Session ID is required" };
      return;
    }

    const cancelled = orchestrator.cancelSession(id);

    if (!cancelled) {
      const session = orchestrator.getSession(id);

      if (!session) {
        ctx.status = 404;
        ctx.body = { error: `Session ${id} not found` };
        return;
      }

      ctx.status = 409;
      ctx.body = { error: `Session ${id} cannot be cancelled (status: ${session.status})` };
      return;
    }

    ctx.status = 200;
    ctx.body = { message: `Session ${id} cancelled successfully` };
  },

  async listSessions(ctx: Context): Promise<void> {
    const sessions = orchestrator.getAllSessions();

    ctx.status = 200;
    ctx.body = { sessions, count: sessions.length };
  },

  async getMetrics(ctx: Context): Promise<void> {
    const stats = orchestrator.getSessionStats();

    ctx.status = 200;
    ctx.body = stats;
  },
});
