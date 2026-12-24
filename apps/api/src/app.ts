import { Hono } from "hono";
import { cors } from "hono/cors";
import { bodyLimit } from "hono/body-limit";
import type { WorkerBindings } from "./lib/env";
import { ensureBootstrap } from "./bootstrap";
import { AppError, toErrorBody } from "./lib/errors";
import {
  requestContext,
  type AppVariables,
} from "./middleware/security";
import { v1 } from "./routes/v1";
import { legacy } from "./routes/legacy";

export function createApp() {
  ensureBootstrap();

  const app = new Hono<{ Bindings: WorkerBindings; Variables: AppVariables }>();

  app.use("*", async (c, next) => {
    // Handle preflight before rate limiting and authentication.
    const origins = (c.env.CORS_ORIGINS || "http://localhost:5173,http://localhost:3000")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const middleware = cors({
      origin: (origin) => (origins.includes(origin) ? origin : ""),
      allowHeaders: [
        "Content-Type",
        "Authorization",
        "X-Request-Id",
        "X-Test-User",
      ],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      maxAge: 86400,
    });
    return middleware(c, next);
  });
  const jsonBodyLimit = bodyLimit({
    maxSize: 16_384,
    onError: () => {
      throw new AppError("PAYLOAD_TOO_LARGE", "Request body is too large", 413);
    },
  });
  app.use("*", async (c, next) => {
    if (c.req.method === "PUT" && /^\/api\/v1\/submissions\/[^/]+\/upload$/.test(c.req.path)) {
      return next();
    }
    return jsonBodyLimit(c, next);
  });
  app.use("*", requestContext);

  app.route("/", legacy);
  app.route("/api/v1", v1);

  app.notFound((c) =>
    c.json(
      {
        error: {
          code: "NOT_FOUND",
          message: "Route not found",
          requestId: c.get("requestId") || "unknown",
        },
      },
      404,
    ),
  );

  app.onError((err, c) => {
    const requestId = c.get("requestId") || crypto.randomUUID();
    const { status, body } = toErrorBody(err, requestId);
    if (status >= 500) {
      console.error(
        JSON.stringify({
          level: "error",
          requestId,
          code: body.error.code,
        }),
      );
    }
    return c.json(body, status);
  });

  return app;
}

export type AppType = ReturnType<typeof createApp>;
