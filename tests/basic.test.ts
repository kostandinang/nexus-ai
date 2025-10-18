import { describe, expect, it } from "vitest";
import { createDefaultTools } from "../src/tools/registry.js";
import { AgentTypeSchema, OrchestrateRequestSchema } from "../src/types/schemas.js";

describe("Schema Validation", () => {
  it("should validate orchestrate request", () => {
    const validRequest = {
      prompt: "Test prompt",
      agentType: "react" as const,
      maxAgents: 3,
      timeout: 120,
    };

    const result = OrchestrateRequestSchema.parse(validRequest);
    expect(result.prompt).toBe("Test prompt");
    expect(result.agentType).toBe("react");
    expect(result.maxAgents).toBe(3);
  });

  it("should validate agent types", () => {
    expect(() => AgentTypeSchema.parse("react")).not.toThrow();
    expect(() => AgentTypeSchema.parse("planner")).not.toThrow();
    expect(() => AgentTypeSchema.parse("reflexion")).not.toThrow();
    expect(() => AgentTypeSchema.parse("invalid")).toThrow();
  });
});

describe("Tool Registry", () => {
  it("should create default tools", () => {
    const registry = createDefaultTools();
    const tools = registry.list();

    expect(tools.length).toBeGreaterThan(0);
    expect(tools.some((tool) => tool.name === "calculator")).toBe(true);
    expect(tools.some((tool) => tool.name === "web_search")).toBe(true);
  });

  it("should execute calculator tool", async () => {
    const registry = createDefaultTools();
    const result = await registry.execute("calculator", { expression: "2 + 2" });

    expect(result.success).toBe(true);
    expect(result.result).toBe(4);
  });
});
