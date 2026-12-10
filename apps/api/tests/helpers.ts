import { createApp } from "../src/app";
import { resetBootstrapForTests, seedAdmin, seedStudent, seedBanned, seedPending } from "../src/bootstrap";
import type { ResourceRecord } from "../src/types";
import publishedMocks from "../fixtures/published_mocks.json";
import slimCatalogue from "../fixtures/slim_catalogue.json";
import type { WorkerBindings } from "../src/lib/env";

export function testEnv(overrides: Partial<WorkerBindings> = {}): WorkerBindings {
  return {
    ENVIRONMENT: "test",
    AUTH_MODE: "synthetic",
    CORS_ORIGINS: "http://localhost:5173",
    REPORTING_TIMEZONE: "Asia/Tokyo",
    RATE_LIMIT_PER_MINUTE: "1000",
    DEV_EXPOSE_CATALOGUE_METADATA: "true",
    SUPABASE_URL: "",
    SUPABASE_ANON_KEY: "",
    ...overrides,
  };
}

export function setupApp(resources?: ResourceRecord[]) {
  const data =
    resources ??
    ([
      ...(slimCatalogue as ResourceRecord[]),
      ...(publishedMocks as ResourceRecord[]),
    ] as ResourceRecord[]);
  resetBootstrapForTests(data, [seedAdmin, seedStudent, seedPending, seedBanned]);
  return createApp();
}

export function syntheticUser(kind: "admin" | "student" | "pending" | "banned") {
  const map = {
    admin: seedAdmin,
    student: seedStudent,
    pending: seedPending,
    banned: seedBanned,
  } as const;
  const u = map[kind];
  return JSON.stringify({
    sub: u.id,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
  });
}

export async function api(
  app: ReturnType<typeof createApp>,
  path: string,
  init: RequestInit & { user?: "admin" | "student" | "pending" | "banned"; env?: WorkerBindings } = {},
) {
  const headers = new Headers(init.headers);
  if (init.user) headers.set("X-Test-User", syntheticUser(init.user));
  const res = await app.request(path, { ...init, headers }, init.env ?? testEnv());
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { res, json, text };
}
