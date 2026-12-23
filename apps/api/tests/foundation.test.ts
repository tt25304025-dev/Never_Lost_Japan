import { getStore } from "../src/repositories/memory-store";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, setupApp, testEnv } from "./helpers";

const subject = "00000000-0000-4000-8000-000000000012";
const email = "student@example.org";
const production = testEnv({
  ENVIRONMENT: "production",
  AUTH_MODE: "supabase",
  DEV_EXPOSE_CATALOGUE_METADATA: "false",
  SUPABASE_URL: "https://example.supabase.invalid",
  SUPABASE_ANON_KEY: "public-test-key",
  SUPABASE_SERVICE_ROLE_KEY: "server-test-key",
});

function fakeSupabase(options: { expired?: boolean; google?: boolean; status?: string } = {}) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const path = new URL(request.url).pathname;
    calls.push(path);
    if (path === "/auth/v1/user") {
      expect(request.headers.get("authorization")).toBe("Bearer test.jwt.token");
      expect(request.headers.get("apikey")).toBe("public-test-key");
      if (options.expired) return Response.json({ code: "bad_jwt", message: "JWT expired" }, { status: 401 });
      return Response.json({
        id: subject, email, email_confirmed_at: "2026-12-10",
        user_metadata: { full_name: "Test Student", role: "admin" },
        identities: options.google === false ? [] : [
          { id: "google-subject", provider: "google", identity_data: { email, email_verified: true } },
        ],
      });
    }
    if (path === "/rest/v1/rpc/nl_profile") {
      expect(request.headers.get("apikey")).toBe("server-test-key");
      expect(await request.json()).toMatchObject({
        subject, account_email: email, account_name: "Test Student", google_sub_id: "google-subject",
      });
      return Response.json({
        id: subject, email, full_name: "Test Student", status: options.status ?? "pending_eligibility",
        role: "student", google_sub: "google-subject",
      });
    }
    return Response.json({ message: "unexpected service request" }, { status: 500 });
  });
  return calls;
}

const headers = { Authorization: "Bearer test.jwt.token" };
afterEach(() => vi.unstubAllGlobals());

describe("Supabase API wiring with mocked HTTP services", () => {
  it("ignores synthetic claims and rejects downstream-expired JWTs before accessing the repository", async () => {
    const calls = fakeSupabase({ expired: true });
    const app = setupApp();
    expect((await api(app, "/api/v1/me", { env: production, user: "admin" })).res.status).toBe(401);
    expect((await api(app, "/api/v1/me", { env: production, headers })).res.status).toBe(401);
    expect(calls).toEqual(["/auth/v1/user"]);
  });

  it("requires a confirmed Google identity", async () => {
    const calls = fakeSupabase({ google: false });
    expect((await api(setupApp(), "/api/v1/me", { env: production, headers })).res.status).toBe(403);
    expect(calls).toEqual(["/auth/v1/user"]);
  });

  it("ignores role metadata and enforces fresh persistent status", async () => {
    const calls = fakeSupabase({ status: "banned" });
    const app = setupApp();
    const me = await api(app, "/api/v1/me", { env: production, headers });
    expect(me.json).toMatchObject({ user: { status: "banned", role: "student" } });
    const admin = await api(app, "/api/v1/admin/statistics", { env: production, headers });
    expect(admin.json).toMatchObject({ error: { code: "BANNED" } });
    const media = await api(app, "/api/v1/resources/TEST/access", { env: production, headers });
    expect(media.res.status).toBe(403);
    expect(calls).toHaveLength(6);
  });
});

describe("request and media authorization regressions", () => {
  it("rejects invalid pagination, media operations, and malformed JSON", async () => {
    const app = setupApp();
    expect((await api(app, "/api/v1/search?pageSize=200")).res.status).toBe(400);
    expect((await api(app, "/api/v1/resources/MOCK-VID-001/access?op=invalid", { user: "student" })).res.status).toBe(400);
    expect((await api(app, "/api/v1/admin/eligible-accounts", { method: "POST", body: "{", user: "admin" })).res.status).toBe(400);
  });

  it("protects direct synthetic media and denies disallowed browser origins", async () => {
    const app = setupApp();
    const path = "/api/v1/media/synthetic/MOCK-VID-001";
    expect((await api(app, path)).res.status).toBe(401);
    expect((await api(app, path, { user: "banned" })).res.status).toBe(403);
    expect((await api(app, path, { user: "student" })).res.status).toBe(200);
    expect((await api(app, "/api/v1/health", { headers: { Origin: "https://outside.example.org" } })).res.headers
      .get("access-control-allow-origin")).toBeNull();
  });

  it("requires explicit video download permission for both grants and synthetic bytes", async () => {
    const grant = "/api/v1/resources/MOCK-VID-001/download";
    const bytes = "/api/v1/media/synthetic/MOCK-VID-001?op=download";
    const app = setupApp();
    for (const path of [grant, bytes]) {
      expect((await api(app, path)).res.status).toBe(401);
      expect((await api(app, path, { user: "pending" })).res.status).toBe(403);
      expect((await api(app, path, { user: "banned" })).res.status).toBe(403);
    }
    expect((await api(app, grant, { user: "student" })).json).toMatchObject({
      capability: { url: bytes },
    });
    const { res } = await api(app, bytes, { user: "student" });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("video/webm");
    expect(res.headers.get("Content-Disposition")).toBe('attachment; filename="MOCK-VID-001.webm"');
    expect(res.headers.get("Cache-Control")).toContain("no-store");

    setupApp(getStore().resources.map((row) => row.public_resource_code === "MOCK-VID-001"
      ? { ...row, download_allowed: false } : row));
    for (const path of [grant, bytes]) {
      expect((await api(app, path, { user: "student" })).json).toMatchObject({
        error: { code: "DOWNLOAD_NOT_ALLOWED" },
      });
    }
    expect((await api(app, "/api/v1/resources/MOCK-VID-001/access?op=watch", { user: "student" })).res.status).toBe(200);
  });

  it("authorizes native synthetic watch ranges with a scoped, expiring grant", async () => {
    const app = setupApp();
    const grant = await api(app, "/api/v1/resources/MOCK-VID-001/access?op=watch", { user: "student" });
    const { capability } = grant.json as { capability: { url: string; expiresInSeconds: number } };
    expect(capability.url).toMatch(/^\/api\/v1\/media\/synthetic\/MOCK-VID-001\?op=watch&grant=[a-f0-9-]+$/);
    const ranged = await api(app, capability.url, { headers: { Range: "bytes=0-31" } });
    expect(ranged.res.status).toBe(206);
    expect(ranged.res.headers.get("Content-Type")).toBe("video/mp4");
    expect(ranged.res.headers.get("Content-Length")).toBe("32");
    expect(ranged.res.headers.get("Content-Range")).toMatch(/^bytes 0-31\/[0-9]+$/);
    expect((await api(app, capability.url, { headers: { Range: "bytes=999999-" } })).res.status).toBe(416);
    expect((await api(app, capability.url.replace("op=watch", "op=download"))).res.status).toBe(401);
    expect((await api(app, capability.url.replace("MOCK-VID-001", "MOCK-PDF-001"))).res.status).toBe(401);
    const user = [...getStore().users.values()].find((profile) => profile.email === "student@neverlost.local")!;
    getStore().users.set(user.id, { ...user, status: "banned" });
    expect((await api(app, capability.url)).res.status).toBe(403);
    getStore().users.set(user.id, user);
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + (capability.expiresInSeconds + 1) * 1000);
    try {
      expect((await api(app, capability.url)).res.status).toBe(401);
    } finally { vi.restoreAllMocks(); }
  });

  it("rate limits requests before authentication", async () => {
    const app = setupApp();
    const env = testEnv({ API_RATE_LIMIT: { limit: async () => ({ success: false }) } });
    const result = await api(app, "/api/v1/me", { env });
    expect(result.res.status).toBe(429);
    expect(result.res.headers.get("Retry-After")).toBe("60");
  });
});
