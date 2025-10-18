import type { ToolRegistry } from "@/tools/registry.js";
import type { Context } from "koa";

export const createAgentHandlers = (toolRegistry: ToolRegistry) => ({
  async getAgentTypes(ctx: Context): Promise<void> {
    const agentTypes = [
      {
        type: "react",
        name: "ReAct Agent",
        description:
          "Uses Reasoning and Acting in an interleaved manner to solve problems step by step",
        features: ["step-by-step reasoning", "tool usage", "iterative problem solving"],
      },
      {
        type: "planner",
        name: "Planner-Executor Agent",
        description: "Creates comprehensive plans before execution and follows them systematically",
        features: ["detailed planning", "systematic execution", "progress validation"],
      },
      {
        type: "reflexion",
        name: "Reflexion Agent",
        description: "Uses self-evaluation and iteration to improve response quality",
        features: ["self-reflection", "quality evaluation", "iterative improvement"],
      },
    ];

    ctx.status = 200;
    ctx.body = {
      agentTypes,
      count: agentTypes.length,
      timestamp: new Date().toISOString(),
    };
  },

  async getTools(ctx: Context): Promise<void> {
    const tools = toolRegistry.list();
    const enabledTools = toolRegistry.getEnabled();

    ctx.status = 200;
    ctx.body = {
      tools,
      enabledCount: enabledTools.length,
      totalCount: tools.length,
      timestamp: new Date().toISOString(),
    };
  },

  async registerTool(ctx: Context): Promise<void> {
    const toolData = ctx.state.validatedData;

    try {
      const mockImplementation = async (params: Record<string, unknown>) => ({
        success: true,
        result: `Mock execution of ${toolData.name} with params: ${JSON.stringify(params)}`,
      });

      toolRegistry.register(toolData, mockImplementation);

      ctx.status = 201;
      ctx.body = {
        message: `Tool '${toolData.name}' registered successfully`,
        tool: toolData,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      ctx.status = 400;
      ctx.body = {
        error: {
          code: "TOOL_REGISTRATION_FAILED",
          message: error instanceof Error ? error.message : "Failed to register tool",
          timestamp: new Date().toISOString(),
        },
      };
    }
  },

  async executeTool(ctx: Context): Promise<void> {
    const { toolName } = ctx.params;
    const parameters = ctx.request.body as Record<string, unknown>;

    if (!toolName) {
      ctx.status = 400;
      ctx.body = {
        error: {
          code: "MISSING_TOOL_NAME",
          message: "Tool name is required",
          timestamp: new Date().toISOString(),
        },
      };
      return;
    }

    try {
      const result = await toolRegistry.execute(toolName, parameters || {});

      ctx.status = 200;
      ctx.body = {
        toolName,
        parameters,
        result,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      ctx.status = 500;
      ctx.body = {
        error: {
          code: "TOOL_EXECUTION_FAILED",
          message: error instanceof Error ? error.message : "Tool execution failed",
          timestamp: new Date().toISOString(),
        },
      };
    }
  },
});
