import { ConcurrencyConfigSchema, LLMConfigSchema, ServerConfigSchema } from "@/types/schemas.js";
import { z } from "zod";

const ConfigSchema = z.object({
  server: ServerConfigSchema,
  llm: LLMConfigSchema,
  concurrency: ConcurrencyConfigSchema,
});

export type Config = z.infer<typeof ConfigSchema>;

const getEnvString = (key: string, defaultValue?: string): string => {
  const value = process.env[key];
  if (!value && defaultValue === undefined) {
    throw new Error(`Environment variable ${key} is required`);
  }
  return value || (defaultValue ?? "");
};

const getEnvNumber = (key: string, defaultValue?: number): number => {
  const value = process.env[key];
  if (!value) {
    if (defaultValue === undefined) {
      throw new Error(`Environment variable ${key} is required`);
    }
    return defaultValue;
  }
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${key} must be a number`);
  }
  return parsed;
};

const getEnvArray = (key: string, defaultValue?: string[]): string[] => {
  const value = process.env[key];
  if (!value) {
    return defaultValue || [];
  }
  return value.split(",").map((item) => item.trim());
};

export const loadConfig = (): Config => {
  const provider = (process.env.LLM_PROVIDER || "openai") as "openai" | "anthropic";

  const llmConfig = {
    provider,
    maxTokens: getEnvNumber("MAX_TOKENS", 4096),
    temperature: getEnvNumber("TEMPERATURE", 0.7),
    timeout: getEnvNumber("LLM_TIMEOUT", 30000),
    model: "",
    apiKey: "",
  };

  // Provider-specific configuration
  if (provider === "anthropic") {
    llmConfig.model = getEnvString("ANTHROPIC_MODEL", "claude-3-sonnet-20240229");
    llmConfig.apiKey = getEnvString("ANTHROPIC_API_KEY");
  } else {
    llmConfig.model = getEnvString("OPENAI_MODEL", "gpt-4");
    llmConfig.apiKey = getEnvString("OPENAI_API_KEY", "");
  }

  const config = {
    server: {
      port: getEnvNumber("PORT", 3000),
      host: getEnvString("HOST", "localhost"),
      corsOrigins: getEnvArray("CORS_ORIGINS", ["*"]),
      requestTimeout: getEnvNumber("REQUEST_TIMEOUT", 300000),
    },
    llm: llmConfig,
    concurrency: {
      maxParallelAgents: getEnvNumber("MAX_PARALLEL_AGENTS", 5),
      maxWorkerPoolSize: getEnvNumber("MAX_WORKER_POOL_SIZE", 10),
      defaultTimeout: getEnvNumber("DEFAULT_TIMEOUT", 120000),
    },
  };

  return ConfigSchema.parse(config);
};

export const createLLMConfigForProvider = (
  provider: "openai" | "anthropic",
  baseConfig: Config
): Config["llm"] => {
  const llmConfig = {
    provider,
    maxTokens: baseConfig.llm.maxTokens,
    temperature: baseConfig.llm.temperature,
    timeout: baseConfig.llm.timeout,
    model: "",
    apiKey: "",
  };

  if (provider === "anthropic") {
    llmConfig.model = getEnvString("ANTHROPIC_MODEL", "claude-3-sonnet-20240229");
    llmConfig.apiKey = getEnvString("ANTHROPIC_API_KEY");
  } else {
    llmConfig.model = getEnvString("OPENAI_MODEL", "gpt-4");
    llmConfig.apiKey = getEnvString("OPENAI_API_KEY", "");
  }

  return llmConfig;
};
