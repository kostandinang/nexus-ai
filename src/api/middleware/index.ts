import type { Context, Next } from "koa";
import type { ZodError, ZodSchema } from "zod";

export interface ValidationError {
  field: string;
  message: string;
}

export const errorHandler =
  () =>
  async (ctx: Context, next: Next): Promise<void> => {
    try {
      await next();
    } catch (error) {
      console.error("Request error:", error);

      if (error instanceof Error) {
        ctx.status = 500;
        ctx.body = {
          error: {
            code: "INTERNAL_ERROR",
            message: error.message,
            timestamp: new Date().toISOString(),
          },
        };
      } else {
        ctx.status = 500;
        ctx.body = {
          error: {
            code: "UNKNOWN_ERROR",
            message: "An unknown error occurred",
            timestamp: new Date().toISOString(),
          },
        };
      }
    }
  };

export const notFoundHandler =
  () =>
  async (ctx: Context, next: Next): Promise<void> => {
    await next();

    if (ctx.status === 404) {
      ctx.body = {
        error: {
          code: "NOT_FOUND",
          message: `Route ${ctx.path} not found`,
          timestamp: new Date().toISOString(),
        },
      };
    }
  };

export const validateRequest = <T>(schema: ZodSchema<T>) => {
  return async (ctx: Context, next: Next): Promise<void> => {
    try {
      const validatedData = schema.parse(ctx.request.body);
      ctx.state.validatedData = validatedData;
      await next();
    } catch (error) {
      if (error instanceof Error && "issues" in error) {
        const zodError = error as ZodError;
        const validationErrors: ValidationError[] = zodError.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }));

        ctx.status = 400;
        ctx.body = {
          error: {
            code: "VALIDATION_ERROR",
            message: "Request validation failed",
            details: validationErrors,
            timestamp: new Date().toISOString(),
          },
        };
        return;
      }

      ctx.status = 400;
      ctx.body = {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request format",
          timestamp: new Date().toISOString(),
        },
      };
    }
  };
};

export const requestLogger =
  () =>
  async (_ctx: Context, next: Next): Promise<void> => {
    await next();
  };

export const timeout = (ms: number) => {
  return async (_ctx: Context, next: Next): Promise<void> => {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Request timeout")), ms);
    });

    await Promise.race([next(), timeoutPromise]);
  };
};

export const rateLimit = (windowMs: number, maxRequests: number) => {
  const requests = new Map<string, { count: number; resetTime: number }>();

  return async (ctx: Context, next: Next): Promise<void> => {
    const clientIp = ctx.request.ip;
    const now = Date.now();
    const windowStart = now - windowMs;

    let clientData = requests.get(clientIp);

    if (!clientData || clientData.resetTime < now) {
      clientData = { count: 1, resetTime: now + windowMs };
      requests.set(clientIp, clientData);
    } else if (clientData.count >= maxRequests) {
      ctx.status = 429;
      ctx.body = {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests",
          retryAfter: Math.ceil((clientData.resetTime - now) / 1000),
          timestamp: new Date().toISOString(),
        },
      };
      return;
    } else {
      clientData.count++;
    }

    for (const [ip, data] of requests) {
      if (data.resetTime < windowStart) {
        requests.delete(ip);
      }
    }

    await next();
  };
};
