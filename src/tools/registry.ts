import type { Tool } from "@/types/schemas.js";

export interface ToolResult {
  success: boolean;
  result: unknown;
  error?: string;
}

export type ToolFunction = (parameters: Record<string, unknown>) => Promise<ToolResult>;

export class ToolRegistry {
  private tools = new Map<string, { definition: Tool; implementation: ToolFunction }>();

  register(tool: Tool, implementation: ToolFunction): void {
    this.tools.set(tool.name, { definition: tool, implementation });
  }

  get(name: string): { definition: Tool; implementation: ToolFunction } | undefined {
    return this.tools.get(name);
  }

  list(): Tool[] {
    return Array.from(this.tools.values()).map((tool) => tool.definition);
  }

  getEnabled(): Tool[] {
    return this.list().filter((tool) => tool.enabled);
  }

  async execute(name: string, parameters: Record<string, unknown>): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        success: false,
        result: null,
        error: `Tool '${name}' not found`,
      };
    }

    if (!tool.definition.enabled) {
      return {
        success: false,
        result: null,
        error: `Tool '${name}' is disabled`,
      };
    }

    try {
      return await tool.implementation(parameters);
    } catch (error) {
      return {
        success: false,
        result: null,
        error: error instanceof Error ? error.message : "Unknown tool error",
      };
    }
  }
}

export const createDefaultTools = (): ToolRegistry => {
  const registry = new ToolRegistry();

  registry.register(
    {
      name: "web_search",
      description: "Search the internet for information",
      parameters: [
        {
          name: "query",
          type: "string",
          description: "Search query terms",
          required: true,
        },
      ],
      enabled: false, // Disabled until real implementation
    },
    async (params) => {
      const query = params.query as string;
      // TODO: Implement actual web search (DuckDuckGo, Serper, etc.)
      return {
        success: false,
        result: null,
        error: `Web search not implemented for query: ${query}`,
      };
    }
  );

  registry.register(
    {
      name: "calculator",
      description: "Perform mathematical calculations",
      parameters: [
        {
          name: "expression",
          type: "string",
          description: "Mathematical expression to evaluate",
          required: true,
        },
      ],
      enabled: true,
    },
    async (params) => {
      const expression = params.expression as string;
      
      // Basic safety check - only allow numbers, operators, parentheses
      if (!/^[0-9+\-*/.() ]+$/.test(expression)) {
        return {
          success: false,
          result: null,
          error: "Expression contains invalid characters",
        };
      }
      
      try {
        // Safer evaluation - could use math.js or similar in production
        const result = Function(`"use strict"; return (${expression})`)();
        return { success: true, result };
      } catch (error) {
        return {
          success: false,
          result: null,
          error: `Invalid expression: ${error instanceof Error ? error.message : 'Parse error'}`,
        };
      }
    }
  );

  registry.register(
    {
      name: "code_executor",
      description: "Execute code in various languages",
      parameters: [
        {
          name: "language",
          type: "string",
          description: "Programming language",
          required: true,
        },
        {
          name: "code",
          type: "string",
          description: "Code to execute",
          required: true,
        },
      ],
      enabled: false, // Too dangerous without sandboxing
    },
    async (params) => {
      const language = params.language as string;
      const code = params.code as string;
      
      // TODO: Implement sandboxed execution (Docker, VM, etc.)
      return {
        success: false,
        result: null,
        error: `Code execution disabled for security. Language: ${language}, Code length: ${code.length} chars`,
      };
    }
  );

  registry.register(
    {
      name: "file_reader",
      description: "Read and analyze files",
      parameters: [
        {
          name: "path",
          type: "string",
          description: "File path to read",
          required: true,
        },
        {
          name: "operation",
          type: "string",
          description: "Operation to perform (read, analyze)",
          required: false,
        },
      ],
      enabled: false, // Security risk without proper validation
    },
    async (params) => {
      const path = params.path as string;
      const operation = (params.operation as string) || "read";
      
      // TODO: Implement secure file reading with path validation and sandboxing
      return {
        success: false,
        result: null,
        error: `File ${operation} disabled for security. Path: ${path}`,
      };
    }
  );

  registry.register(
    {
      name: "data_analyzer",
      description: "Analyze structured data",
      parameters: [
        {
          name: "data",
          type: "string",
          description: "Data to analyze",
          required: true,
        },
        {
          name: "type",
          type: "string",
          description: "Data type (csv, json, xml)",
          required: true,
        },
      ],
      enabled: true,
    },
    async (params) => {
      const data = params.data as string;
      const type = params.type as string;
      
      if (!['csv', 'json', 'xml'].includes(type.toLowerCase())) {
        return {
          success: false,
          result: null,
          error: `Unsupported data type: ${type}`,
        };
      }
      
      try {
        // Basic analysis - could be expanded with actual parsing libraries
        const analysis = {
          type,
          length: data.length,
          lines: data.split('\n').length,
          preview: data.slice(0, 200),
        };
        
        return { success: true, result: analysis };
      } catch (error) {
        return {
          success: false,
          result: null,
          error: `Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        };
      }
    }
  );

  return registry;
};
