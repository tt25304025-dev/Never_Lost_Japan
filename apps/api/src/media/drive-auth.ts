import { AppError } from "../lib/errors";
import type { AppEnv } from "../lib/env";

const tokenUrl = "https://oauth2.googleapis.com/token";
const driveScope = "https://www.googleapis.com/auth/drive.readonly";
const refreshSkewMs = 5 * 60 * 1000;

type CachedToken = { token: string; expiresAt: number };

let cached: CachedToken | null = null;
let inflight: Promise<string> | null = null;

export function resetDriveTokenCache() {
  cached = null;
  inflight = null;
}

export function driveCredentialConfigured(env: AppEnv) {
  if (env.GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL && env.GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY) return true;
  return staticTokenAllowed(env) && Boolean(env.GOOGLE_DRIVE_ACCESS_TOKEN);
}

function staticTokenAllowed(env: AppEnv) {
  if (env.ENVIRONMENT === "production") return false;
  if (env.ENVIRONMENT === "test") return true;
  return env.GOOGLE_DRIVE_ALLOW_STATIC_TOKEN;
}

function pemBytes(pem: string) {
  const body = pem.replace(/\\n/g, "\n").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const binary = atob(body);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function encode(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function encodeJson(value: unknown) {
  return encode(new TextEncoder().encode(JSON.stringify(value)));
}

async function signedAssertion(env: AppEnv, now: number) {
  const issued = Math.floor(now / 1000);
  const header = encodeJson({ alg: "RS256", typ: "JWT" });
  const claims = encodeJson({
    iss: env.GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL,
    scope: driveScope,
    aud: tokenUrl,
    iat: issued,
    exp: issued + 3600,
  });
  const unsigned = `${header}.${claims}`;
  let key: CryptoKey;
  try {
    key = await crypto.subtle.importKey(
      "pkcs8",
      pemBytes(env.GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
  } catch {
    throw new AppError("MEDIA_UNAVAILABLE", "Media provider credential is not usable", 503);
  }
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  return `${unsigned}.${encode(signature)}`;
}

async function requestToken(env: AppEnv, fetchImpl: typeof fetch, now: number) {
  const assertion = await signedAssertion(env, now);
  let lastFailure: AppError | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetchImpl(tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
          assertion,
        }),
        signal: controller.signal,
      });
      if (response.status === 400 || response.status === 401 || response.status === 403) {
        throw new AppError("MEDIA_UNAVAILABLE", "Media provider credential was rejected", 503);
      }
      if (!response.ok) {
        lastFailure = new AppError("MEDIA_UNAVAILABLE", "Media provider authorization failed", 503);
        if (attempt < 2 && (response.status === 429 || response.status >= 500)) continue;
        throw lastFailure;
      }
      const payload = await response.json() as { access_token?: string; expires_in?: number };
      if (!payload.access_token || !payload.expires_in) {
        throw new AppError("MEDIA_UNAVAILABLE", "Media provider authorization failed", 503);
      }
      cached = { token: payload.access_token, expiresAt: now + payload.expires_in * 1000 };
      return cached.token;
    } catch (error) {
      if (error instanceof AppError) throw error;
      lastFailure = new AppError("MEDIA_UNAVAILABLE", "Media provider authorization timed out", 503);
      if (attempt === 2) throw lastFailure;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastFailure ?? new AppError("MEDIA_UNAVAILABLE", "Media provider authorization failed", 503);
}

export async function driveAccessToken(env: AppEnv, options: { now?: number; fetchImpl?: typeof fetch; force?: boolean } = {}) {
  const now = options.now ?? Date.now();
  if (!options.force && cached && cached.expiresAt - now > refreshSkewMs) return cached.token;
  if (env.GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL && env.GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY) {
    if (!inflight) {
      inflight = requestToken(env, options.fetchImpl ?? fetch, now).finally(() => {
        inflight = null;
      });
    }
    return inflight;
  }
  if (staticTokenAllowed(env) && env.GOOGLE_DRIVE_ACCESS_TOKEN) return env.GOOGLE_DRIVE_ACCESS_TOKEN;
  throw new AppError("MEDIA_UNAVAILABLE", "Media provider credential is not configured", 503);
}
