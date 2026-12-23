import { createMiddleware } from "hono/factory";
import type { AppEnv, WorkerBindings } from "../lib/env";
import { parseEnv } from "../lib/env";
import { AppError } from "../lib/errors";
import { resolveSyntheticUser, touchActivity } from "../services/auth";
import type { UserProfile } from "../types";
import { SupabaseRepository } from "../repositories/supabase";

export type AppVariables = {
  requestId: string;
  env: AppEnv;
  user: UserProfile | null;
  repository: SupabaseRepository | undefined;
};

let nextSweep = 0;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function localRetryAfter(key: string, limit: number) {
  const now = Date.now();
  if (now >= nextSweep) {
    for (const [ip, entry] of rateBuckets) {
      if (entry.resetAt <= now) rateBuckets.delete(ip);
    }
    nextSweep = now + 60_000;
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (!bucket && rateBuckets.size >= 10_000) return 60;
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return 0;
  }
  bucket.count += 1;
  return bucket.count > limit ? Math.ceil((bucket.resetAt - now) / 1000) : 0;
}

export const requestContext = createMiddleware<{
  Bindings: WorkerBindings;
  Variables: AppVariables;
}>(async (c, next) => {
  const suppliedId = c.req.header("x-request-id");
  const requestId = suppliedId && /^[a-zA-Z0-9_-]{1,80}$/.test(suppliedId) ? suppliedId : crypto.randomUUID();
  c.set("requestId", requestId);
  c.header("X-Request-Id", requestId);
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  c.header("Cross-Origin-Resource-Policy", "same-site");

  const env = parseEnv(c.env ?? {});
  c.set("env", env);

  const ip = c.req.header("cf-connecting-ip") || "unknown";
  const binding = c.env?.API_RATE_LIMIT;
  const retryAfter = binding
    ? await binding.limit({ key: ip }).then(({ success }) => success ? 0 : 60)
    : localRetryAfter(ip, env.RATE_LIMIT_PER_MINUTE);
  if (retryAfter) {
    c.header("Retry-After", String(retryAfter));
    throw new AppError("RATE_LIMITED", "Too many requests", 429);
  }

  const repository = env.AUTH_MODE === "supabase" ? new SupabaseRepository(env) : undefined;
  c.set("repository", repository);
  const user = repository
    ? await repository.resolveUser(c.req.header("authorization"))
    : resolveSyntheticUser(c.req.header("x-test-user"), env);
  c.set("user", user);
  if (!repository && (user?.status === "approved" || user?.status === "administrator")) touchActivity(user, env);
  await next();
});
