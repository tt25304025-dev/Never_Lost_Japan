import { afterEach, describe, expect, it, vi } from "vitest";
import { parseEnv } from "../src/lib/env";
import { driveAccessToken, resetDriveTokenCache } from "../src/media/drive-auth";

async function testKey() {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  ) as CryptoKeyPair;
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey) as ArrayBuffer);
  let binary = "";
  for (const byte of pkcs8) binary += String.fromCharCode(byte);
  return `-----BEGIN PRIVATE KEY-----\n${btoa(binary)}\n-----END PRIVATE KEY-----`;
}

function env(privateKey: string, overrides: Record<string, string> = {}) {
  return parseEnv({
    ENVIRONMENT: "test",
    AUTH_MODE: "synthetic",
    GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL: "pilot@media.iam.gserviceaccount.com",
    GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY: privateKey,
    GOOGLE_DRIVE_ACCESS_TOKEN: "static-test-token",
    ...overrides,
  });
}

afterEach(() => {
  resetDriveTokenCache();
  vi.unstubAllGlobals();
});

describe("Google Drive service account tokens", () => {
  it("caches tokens, refreshes before expiry, and coalesces concurrent refreshes", async () => {
    const privateKey = await testKey();
    let calls = 0;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls += 1;
      expect(String(input)).toBe("https://oauth2.googleapis.com/token");
      const body = String(init?.body ?? "");
      expect(body).toContain("grant_type=");
      expect(body).not.toContain("static-test-token");
      await new Promise((resolve) => setTimeout(resolve, 20));
      return Response.json({ access_token: `token-${calls}`, expires_in: 3600, token_type: "Bearer" });
    }) as unknown as typeof fetch;

    const started = Date.now();
    const [first, second] = await Promise.all([
      driveAccessToken(env(privateKey), { now: started, fetchImpl }),
      driveAccessToken(env(privateKey), { now: started, fetchImpl }),
    ]);
    expect(first).toBe(second);
    expect(calls).toBe(1);
    expect(await driveAccessToken(env(privateKey), { now: started + 10_000, fetchImpl })).toBe(first);

    const refreshed = await driveAccessToken(env(privateKey), { now: started + 3_400_000, fetchImpl });
    expect(refreshed).not.toBe(first);
    expect(calls).toBe(2);
  });

  it("sanitizes revoked credentials and does not use a static token in production", async () => {
    const privateKey = await testKey();
    const fetchImpl = vi.fn(async () => Response.json({ error: "invalid_grant", private_key: privateKey }, { status: 400 })) as unknown as typeof fetch;
    await expect(driveAccessToken(env(privateKey), { fetchImpl })).rejects.toMatchObject({
      message: "Media provider credential was rejected",
    });

    const production = parseEnv({
      ENVIRONMENT: "production",
      AUTH_MODE: "supabase",
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "public-key",
      SUPABASE_SERVICE_ROLE_KEY: "server-key",
      GOOGLE_DRIVE_ACCESS_TOKEN: "static-test-token",
      GOOGLE_DRIVE_ALLOW_STATIC_TOKEN: "true",
    });
    await expect(driveAccessToken(production)).rejects.toMatchObject({
      message: "Media provider credential is not configured",
    });
  });
});
