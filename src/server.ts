import { Orchestrator } from "@/agents/orchestrator.js";
import {
  errorHandler,
  notFoundHandler,
  rateLimit,
  requestLogger,
  timeout,
} from "@/api/middleware/index.js";
import { createRouter } from "@/api/routes.js";
import { loadConfig } from "@/config/config.js";
import { createLLMClient } from "@/llm/client.js";
import { createDefaultTools } from "@/tools/registry.js";
import cors from "@koa/cors";
import Koa from "koa";
import bodyParser from "koa-bodyparser";
import helmet from "koa-helmet";
import { showStartupAnimation, showShutdownMessage, showShutdownComplete, showShutdownTimeout } from "@/utils/animation.js";

const createApp = (config: ReturnType<typeof loadConfig>, orchestrator: Orchestrator, llmClient: ReturnType<typeof createLLMClient>, toolRegistry: ReturnType<typeof createDefaultTools>) => {
  const app = new Koa();

  app.use(errorHandler());
  app.use(requestLogger());
  app.use(timeout(config.server.requestTimeout));
  app.use(rateLimit(60000, 100));
  app.use(helmet());
  
  app.use(cors({
    origin: (ctx) => {
      if (config.server.corsOrigins.length === 1 && config.server.corsOrigins[0] === "*") {
        return "*";
      }
      const origin = ctx.headers.origin;
      return config.server.corsOrigins.includes(origin || "") ? origin || "" : "";
    },
    credentials: true,
    maxAge: 86400,
  }));
  
  app.use(bodyParser({
    jsonLimit: "10mb",
    textLimit: "10mb",
  }));

  const router = createRouter(orchestrator, llmClient, toolRegistry);
  app.use(router.routes());
  app.use(router.allowedMethods());
  app.use(notFoundHandler());

  return app;
};

const setupGracefulShutdown = (server: ReturnType<Koa['listen']>, orchestrator: Orchestrator) => {
  const gracefulShutdown = (signal: string) => {
    showShutdownMessage(signal);
    
    server.close(() => {
      orchestrator.cleanup();
      showShutdownComplete();
      process.exit(0);
    });

    setTimeout(() => {
      showShutdownTimeout();
      process.exit(1);
    }, 10000);
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
};

const startServer = async (): Promise<void> => {
  try {
    const config = loadConfig();
    const llmClient = createLLMClient(config.llm);
    const toolRegistry = createDefaultTools();
    
    const orchestrator = new Orchestrator(llmClient, toolRegistry, {
      maxConcurrentSessions: config.concurrency.maxWorkerPoolSize,
      maxParallelAgents: config.concurrency.maxParallelAgents,
      defaultTimeout: config.concurrency.defaultTimeout,
      baseConfig: config,
    });

    const app = createApp(config, orchestrator, llmClient, toolRegistry);
    
    const server = app.listen(config.server.port, config.server.host, async () => {
      await showStartupAnimation(config.server.port, config.server.host);
    });

    setupGracefulShutdown(server, orchestrator);
    setInterval(() => orchestrator.cleanup(), 60 * 60 * 1000);
    
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
};

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
