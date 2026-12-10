import { createClient } from "@supabase/supabase-js";
import { AppError } from "../lib/errors";
import type { AppEnv } from "../lib/env";
import {
  getStore,
  recordAudit,
  recordDailyActivity,
} from "../repositories/memory-store";
import type { UserProfile, UserRole } from "../types";

export type SyntheticClaims = {
  sub: string;
  email: string;
  fullName?: string;
  role?: UserRole;
};

function nowIso() {
  return new Date().toISOString();
}

export function ensureUserFromIdentity(
  identity: {
    id: string;
    email: string;
    fullName?: string;
    role?: UserRole;
  },
  env: AppEnv,
): UserProfile {
  const store = getStore();
  const email = identity.email.toLowerCase();
  const existingId = store.usersByEmail.get(email);
  if (existingId) {
    const existing = store.users.get(existingId)!;
    if (existing.status === "banned") return existing;
    return existing;
  }

  const eligible = store.eligibleAccounts.has(email);
  const isAdmin = identity.role === "admin" || email === "admin@neverlost.local";
  const user: UserProfile = {
    id: identity.id,
    email,
    fullName: identity.fullName || email.split("@")[0],
    role: isAdmin ? "admin" : "student",
    status: isAdmin ? "administrator" : eligible ? "approved" : "pending_eligibility",
    googleSub: identity.id,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    bannedAt: null,
    bannedReason: null,
    approvedAt: isAdmin || eligible ? nowIso() : null,
  };
  store.users.set(user.id, user);
  store.usersByEmail.set(email, user.id);
  recordAudit({
    actorUserId: user.id,
    action: "user.created",
    resource: user.id,
    details: { status: user.status, authMode: env.AUTH_MODE },
    ip: null,
    userAgent: null,
  });
  return user;
}

export async function resolveUserFromRequest(
  authorization: string | undefined,
  syntheticHeader: string | undefined,
  env: AppEnv,
): Promise<UserProfile | null> {
  if (env.AUTH_MODE === "synthetic") {
    if (!syntheticHeader) return null;
    let claims: SyntheticClaims;
    try {
      claims = JSON.parse(syntheticHeader) as SyntheticClaims;
    } catch {
      throw new AppError("INVALID_AUTH", "Invalid synthetic auth header", 401);
    }
    if (!claims.sub || !claims.email) {
      throw new AppError("INVALID_AUTH", "Synthetic auth requires sub and email", 401);
    }
    return ensureUserFromIdentity(
      {
        id: claims.sub,
        email: claims.email,
        fullName: claims.fullName,
        role: claims.role,
      },
      env,
    );
  }

  if (!authorization?.startsWith("Bearer ")) return null;
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) return null;
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    throw new AppError("AUTH_MISCONFIGURED", "Supabase auth is not configured", 503);
  }
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    throw new AppError("UNAUTHORIZED", "Invalid or expired session", 401);
  }
  const email = data.user.email;
  if (!email) {
    throw new AppError("UNAUTHORIZED", "Authenticated user has no email", 401);
  }
  const fullName =
    (data.user.user_metadata?.full_name as string | undefined) ||
    (data.user.user_metadata?.name as string | undefined);
  return ensureUserFromIdentity(
    {
      id: data.user.id,
      email,
      fullName,
    },
    env,
  );
}

export function assertApproved(user: UserProfile | null): UserProfile {
  if (!user) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  if (user.status === "banned") {
    throw new AppError("BANNED", "Account is banned", 403);
  }
  if (user.status === "pending_eligibility" || user.status === "authenticated") {
    throw new AppError("PENDING_ELIGIBILITY", "Account awaiting approval", 403);
  }
  if (user.status !== "approved" && user.status !== "administrator") {
    throw new AppError("FORBIDDEN", "Account not approved", 403);
  }
  return user;
}

export function assertAdmin(user: UserProfile | null): UserProfile {
  const u = assertApproved(user);
  if (u.role !== "admin" || u.status !== "administrator") {
    throw new AppError("FORBIDDEN", "Administrator access required", 403);
  }
  return u;
}

export function touchActivity(user: UserProfile, env: AppEnv) {
  recordDailyActivity(user.id, "session_active", env.REPORTING_TIMEZONE);
}

export function listUsers(query: string | undefined, page: number, pageSize: number) {
  const users = [...getStore().users.values()];
  const q = (query || "").toLowerCase().trim();
  const filtered = q
    ? users.filter(
        (u) =>
          u.email.includes(q) ||
          u.fullName.toLowerCase().includes(q) ||
          u.id.includes(q),
      )
    : users;
  filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const total = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function patchUserStatus(
  userId: string,
  status: "approved" | "banned" | "pending_eligibility",
  actor: UserProfile,
  reason?: string,
) {
  const store = getStore();
  const user = store.users.get(userId);
  if (!user) throw new AppError("NOT_FOUND", "User not found", 404);
  if (user.id === actor.id) {
    throw new AppError("INVALID", "Cannot change your own status this way", 400);
  }
  user.status =
    status === "approved"
      ? user.role === "admin"
        ? "administrator"
        : "approved"
      : status;
  user.updatedAt = nowIso();
  if (status === "banned") {
    user.bannedAt = nowIso();
    user.bannedReason = reason || "Banned by administrator";
  } else {
    user.bannedAt = null;
    user.bannedReason = null;
  }
  if (status === "approved") {
    user.approvedAt = nowIso();
  }
  recordAudit({
    actorUserId: actor.id,
    action: `user.status.${status}`,
    resource: user.id,
    details: { reason: reason || null },
    ip: null,
    userAgent: null,
  });
  return user;
}

export function upsertEligibleEmail(
  email: string,
  note: string | null,
  actor: UserProfile,
) {
  const store = getStore();
  const normalized = email.toLowerCase();
  const row = {
    id: crypto.randomUUID(),
    email: normalized,
    note,
    createdAt: nowIso(),
    createdBy: actor.id,
  };
  store.eligibleAccounts.set(normalized, row);
  const existingId = store.usersByEmail.get(normalized);
  if (existingId) {
    const user = store.users.get(existingId)!;
    if (user.status === "pending_eligibility" || user.status === "authenticated") {
      user.status = user.role === "admin" ? "administrator" : "approved";
      user.approvedAt = nowIso();
      user.updatedAt = nowIso();
    }
  }
  recordAudit({
    actorUserId: actor.id,
    action: "eligible_account.upsert",
    resource: normalized,
    details: { note },
    ip: null,
    userAgent: null,
  });
  return row;
}

export function removeEligibleEmail(email: string, actor: UserProfile) {
  const store = getStore();
  const normalized = email.toLowerCase();
  const existed = store.eligibleAccounts.delete(normalized);
  if (!existed) throw new AppError("NOT_FOUND", "Eligible account not found", 404);
  recordAudit({
    actorUserId: actor.id,
    action: "eligible_account.remove",
    resource: normalized,
    details: {},
    ip: null,
    userAgent: null,
  });
}
