import { AppError } from "../lib/errors";
import { getStore } from "../repositories/memory-store";

export const syntheticWatchLifetime = 120;
const grants = new Map<string, { userId: string; code: string; expires: number }>();
let nextCleanup = 0;

export function issueSyntheticWatch(userId: string, code: string) {
  const now = Date.now();
  if (now >= nextCleanup) {
    for (const [token, grant] of grants) {
      if (grant.expires <= now) grants.delete(token);
    }
    nextCleanup = now + 10_000;
  }
  if (grants.size >= 2048) throw new AppError("MEDIA_UNAVAILABLE", "Try requesting playback again shortly", 503);
  const token = crypto.randomUUID();
  grants.set(token, { userId, code, expires: now + syntheticWatchLifetime * 1000 });
  return token;
}

export function syntheticWatchUser(token: string, code: string) {
  const grant = grants.get(token);
  if (!grant || grant.code !== code || grant.expires <= Date.now()) return null;
  return getStore().users.get(grant.userId) ?? null;
}
