import { createMiddleware } from "hono/factory";
import type { AppEnv, WorkerBindings } from "../lib/env";
import { parseEnv } from "../lib/env";
import { toErrorBody } from "../lib/errors";
import { resolveUserFromRequest, touchActivity } from "../services/auth";
import type { UserProfile } from "../types";

export type AppVariables = {
  requestId: string;
  env: AppEnv;
  user: UserProfile | null;
};

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export const requestContext = createMiddleware<{
  Bindings: WorkerBindings;
  Variables: AppVariables;
}>(async (c, next) => {
  const requestId = c.req.header("x-request-id") || crypto.randomUUID();
  c.set("requestId", requestId);
  c.header("X-Request-Id", requestId);
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  c.header("Cross-Origin-Resource-Policy", "same-site");

  const env = parseEnv({
    ENVIRONMENT: c.env.ENVIRONMENT ?? "development",
    AUTH_MODE: c.env.AUTH_MODE ?? "synthetic",
    CORS_ORIGINS: c.env.CORS_ORIGINS ?? "http://localhost:5173,http://localhost:3000",
    REPORTING_TIMEZONE: c.env.REPORTING_TIMEZONE ?? "Asia/Tokyo",
    RATE_LIMIT_PER_MINUTE: c.env.RATE_LIMIT_PER_MINUTE ?? "120",
    DEV_EXPOSE_CATALOGUE_METADATA: c.env.DEV_EXPOSE_CATALOGUE_METADATA ?? "false",
    SUPABASE_URL: c.env.SUPABASE_URL ?? "",
    SUPABASE_ANON_KEY: c.env.SUPABASE_ANON_KEY ?? "",
    SUPABASE_SERVICE_ROLE_KEY: c.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    SYNTHETIC_AUTH_SECRET: c.env.SYNTHETIC_AUTH_SECRET ?? "",
  });
  c.set("env", env);

  // Simple in-memory rate limit (per isolate; adequate for ~150 DAU planning target)
  const ip =
    c.req.header("cf-connecting-ip") ||
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || bucket.resetAt < now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
  } else {
    bucket.count += 1;
    if (bucket.count > env.RATE_LIMIT_PER_MINUTE) {
      return c.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many requests",
            requestId,
          },
        },
        429,
      );
    }
  }

  try {
    const user = await resolveUserFromRequest(
      c.req.header("authorization"),
      c.req.header("x-test-user"),
      env,
    );
    c.set("user", user);
    if (user) touchActivity(user, env);
    await next();
  } catch (err) {
    const { status, body } = toErrorBody(err, requestId);
    if (status >= 500) {
      console.error(
        JSON.stringify({
          level: "error",
          requestId,
          path: c.req.path,
          code: body.error.code,
          message: err instanceof Error ? err.message : "unknown",
        }),
      );
    }
    return c.json(body, status);
  }
});

export const errorHandler = createMiddleware<{
  Bindings: WorkerBindings;
  Variables: AppVariables;
}>(async (c, next) => {
  try {
    await next();
  } catch (err) {
    const requestId = c.get("requestId") || "unknown";
    const { status, body } = toErrorBody(err, requestId);
    if (status >= 500) {
      console.error(
        JSON.stringify({
          level: "error",
          requestId,
          path: c.req.path,
          code: body.error.code,
        }),
      );
    }
    return c.json(body, status);
  }
});
