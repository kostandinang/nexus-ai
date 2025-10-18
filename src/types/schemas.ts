import { z } from "zod";

export const AgentTypeSchema = z.enum(["react", "planner", "reflexion"]);
export type AgentType = z.infer<typeof AgentTypeSchema>;

export const PipelineConfigSchema = z.object({
  enabledSteps: z.array(z.string()).optional(),
  stepConfig: z.record(z.unknown()).optional(),
  parallelExec: z.boolean().default(true),
});
export type PipelineConfig = z.infer<typeof PipelineConfigSchema>;

export const OrchestrateRequestSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
  agentType: AgentTypeSchema,
  pipelineConfig: PipelineConfigSchema.optional(),
  maxAgents: z.number().int().min(1).max(10).default(3),
  timeout: z.number().int().min(10).max(300).default(120),
  context: z.record(z.unknown()).optional(),
  llmProvider: z.enum(["openai", "anthropic"]).optional(),
});
export type OrchestrateRequest = z.infer<typeof OrchestrateRequestSchema>;

export const IntentSchema = z.object({
  description: z.string(),
  requiredTools: z.array(z.string()),
  complexity: z.enum(["simple", "moderate", "complex"]),
  suggestedAgentCount: z.number().int().min(1).max(10),
});
export type Intent = z.infer<typeof IntentSchema>;

export const AgentStepSchema = z.object({
  stepId: z.string(),
  type: z.enum(["thought", "action", "observation", "reflection"]),
  content: z.string(),
  timestamp: z.date(),
  metadata: z.record(z.unknown()).optional(),
});
export type AgentStep = z.infer<typeof AgentStepSchema>;

export const AgentResultSchema = z.object({
  agentId: z.string(),
  type: AgentTypeSchema,
  status: z.enum(["pending", "running", "completed", "failed", "cancelled"]),
  output: z.string(),
  toolsUsed: z.array(z.string()),
  steps: z.array(AgentStepSchema),
  tokens: z.number().int().min(0),
  executionTimeMs: z.number().min(0),
  error: z.string().optional(),
});
export type AgentResult = z.infer<typeof AgentResultSchema>;

export const OrchestrateResponseSchema = z.object({
  sessionId: z.string(),
  status: z.enum(["pending", "running", "completed", "failed", "cancelled"]),
  detectedIntent: IntentSchema,
  agents: z.array(AgentResultSchema),
  executionTimeMs: z.number().min(0),
  totalTokens: z.number().int().min(0),
  createdAt: z.date(),
  completedAt: z.date().optional(),
});
export type OrchestrateResponse = z.infer<typeof OrchestrateResponseSchema>;

export const ToolParameterSchema = z.object({
  name: z.string(),
  type: z.enum(["string", "number", "boolean", "array", "object"]),
  description: z.string(),
  required: z.boolean().default(false),
  schema: z.record(z.unknown()).optional(),
});
export type ToolParameter = z.infer<typeof ToolParameterSchema>;

export const ToolSchema = z.object({
  name: z.string(),
  description: z.string(),
  parameters: z.array(ToolParameterSchema),
  enabled: z.boolean().default(true),
});
export type Tool = z.infer<typeof ToolSchema>;

export const SessionSchema = z.object({
  id: z.string(),
  status: z.enum(["pending", "running", "completed", "failed", "cancelled"]),
  request: OrchestrateRequestSchema,
  response: OrchestrateResponseSchema.optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Session = z.infer<typeof SessionSchema>;

export type PipelineStepConfig = {
  name: string;
  enabled: boolean;
  config?: Record<string, unknown>;
};

export const LLMConfigSchema = z.object({
  provider: z.enum(["openai", "anthropic"]).default("openai"),
  model: z.string().default("gpt-4"),
  apiKey: z.string(),
  maxTokens: z.number().int().positive().default(4096),
  temperature: z.number().min(0).max(2).default(0.7),
  timeout: z.number().int().positive().default(30000),
});
export type LLMConfig = z.infer<typeof LLMConfigSchema>;

export const ServerConfigSchema = z.object({
  port: z.number().int().positive().default(3000),
  host: z.string().default("localhost"),
  corsOrigins: z.array(z.string()).default(["*"]),
  requestTimeout: z.number().int().positive().default(300000),
});
export type ServerConfig = z.infer<typeof ServerConfigSchema>;

export const ConcurrencyConfigSchema = z.object({
  maxParallelAgents: z.number().int().positive().default(5),
  maxWorkerPoolSize: z.number().int().positive().default(10),
  defaultTimeout: z.number().int().positive().default(120000),
});
export type ConcurrencyConfig = z.infer<typeof ConcurrencyConfigSchema>;

export type ApiError = {
  message: string;
  details?: Record<string, unknown>;
};

export type HealthCheck = {
  status: "healthy" | "unhealthy";
  version: string;
  uptime: number;
};

export type Metrics = {
  totalSessions: number;
  activeSessions: number;
  completedSessions: number;
  failedSessions: number;
  averageExecutionTime: number;
  totalTokensUsed: number;
  timestamp: Date;
};
