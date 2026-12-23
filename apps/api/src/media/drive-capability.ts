import { AppError } from "../lib/errors";
import type { MediaOperation } from "../types";

export const driveCapabilityLifetime = 120;

export type DriveCapability = {
  userId: string;
  resourceId: string;
  code: string;
  operation: MediaOperation;
  exp: number;
};

function encode(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decode(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
}

function equal(left: Uint8Array, right: Uint8Array) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}

export async function issueDriveCapability(secret: string, input: Omit<DriveCapability, "exp">, now = Date.now()) {
  if (!secret) throw new AppError("MEDIA_UNAVAILABLE", "Media capability signing is not configured", 503);
  const payload: DriveCapability = { ...input, exp: Math.floor(now / 1000) + driveCapabilityLifetime };
  const body = encode(new TextEncoder().encode(JSON.stringify(payload)));
  return `${body}.${encode(await hmac(secret, body))}`;
}

export async function readDriveCapability(secret: string, token: string, now = Date.now()): Promise<DriveCapability> {
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra) throw new AppError("UNAUTHORIZED", "Invalid media capability", 401);
  let expected: Uint8Array;
  let actual: Uint8Array;
  try {
    expected = await hmac(secret, body);
    actual = decode(signature);
  } catch {
    throw new AppError("UNAUTHORIZED", "Invalid media capability", 401);
  }
  if (!equal(expected, actual)) throw new AppError("UNAUTHORIZED", "Invalid media capability", 401);
  let payload: DriveCapability;
  try {
    payload = JSON.parse(new TextDecoder().decode(decode(body))) as DriveCapability;
  } catch {
    throw new AppError("UNAUTHORIZED", "Invalid media capability", 401);
  }
  if (!payload.userId || !payload.resourceId || !payload.code || !payload.operation || !payload.exp) {
    throw new AppError("UNAUTHORIZED", "Invalid media capability", 401);
  }
  if (payload.exp <= Math.floor(now / 1000)) {
    throw new AppError("UNAUTHORIZED", "Media capability has expired", 401);
  }
  return payload;
}
