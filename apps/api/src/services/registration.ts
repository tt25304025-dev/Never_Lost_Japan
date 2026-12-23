import { AppError } from "../lib/errors";
import type { AppEnv } from "../lib/env";
import { getStore, recordAudit } from "../repositories/memory-store";
import type { SupabaseRepository } from "../repositories/supabase";
import type {
  AdminRegistrationItem,
  NicRegistrationRecord,
  Paginated,
  UserProfile,
} from "../types";
import {
  computeNicFingerprint,
  resolveNicFingerprintSecret,
  validateSriLankanNic,
} from "./nic";

const regRateBuckets = new Map<string, { count: number; resetAt: number }>();

export function enforceRegistrationRateLimit(userId: string, maxPerMinute = 8) {
  const now = Date.now();
  const bucket = regRateBuckets.get(userId);
  if (!bucket || bucket.resetAt <= now) {
    if (!bucket && regRateBuckets.size > 10_000) regRateBuckets.clear();
    regRateBuckets.set(userId, { count: 1, resetAt: now + 60_000 });
    return;
  }
  bucket.count += 1;
  if (bucket.count > maxPerMinute) {
    throw new AppError(
      "RATE_LIMITED",
      "Too many registration attempts. Please wait a minute and try again.",
      429,
    );
  }
}

export function resetRegistrationRateLimitForTests() {
  regRateBuckets.clear();
}

export interface SubmitRegistrationInput {
  nic?: string;
  manualReview?: boolean;
  reason?: string;
  termsAccepted: boolean;
}

export interface SubmitRegistrationResult {
  user: UserProfile;
  registration: NicRegistrationRecord | null;
  autoApproved: boolean;
  alreadyApproved: boolean;
}

function nowIso() {
  return new Date().toISOString();
}

export async function getMyRegistration(
  user: UserProfile,
  repo?: SupabaseRepository,
): Promise<{ user: UserProfile; registration: NicRegistrationRecord | null }> {
  if (repo) {
    const registration = await repo.myRegistration(user.id);
    return { user, registration };
  }
  const registration = getStore().nicRegistrations.get(user.id) ?? null;
  return { user, registration };
}

export async function submitNicRegistration(
  user: UserProfile,
  input: SubmitRegistrationInput,
  env: AppEnv,
  repo?: SupabaseRepository,
): Promise<SubmitRegistrationResult> {
  if (user.status === "banned") {
    throw new AppError("BANNED", "Account is banned", 403);
  }

  if (user.status === "approved" || user.status === "administrator") {
    const current = await getMyRegistration(user, repo);
    return {
      user: current.user,
      registration: current.registration,
      autoApproved: false,
      alreadyApproved: true,
    };
  }

  if (!input.termsAccepted) {
    throw new AppError(
      "TERMS_REQUIRED",
      "You must accept the Terms and Privacy Policy to complete registration.",
      400,
    );
  }

  enforceRegistrationRateLimit(user.id);

  const termsAcceptedAt = nowIso();
  const rawNic = input.nic ?? "";
  const nicResult = validateSriLankanNic(rawNic);

  const manualRequested = Boolean(input.manualReview);
  const isValidForAuto = !manualRequested && nicResult.valid;
  const validationReason = manualRequested
    ? input.reason?.trim() || "manual_review_requested"
    : nicResult.reason;

  let fingerprint: string | null = null;
  if (isValidForAuto && nicResult.canonicalNic) {
    const secret = resolveNicFingerprintSecret(env);
    fingerprint = await computeNicFingerprint(nicResult.canonicalNic, secret);
  }

  if (repo) {
    const res = await repo.registerNic({
      userId: user.id,
      nicFingerprint: fingerprint,
      nicLast4: nicResult.last4,
      nicFormat: nicResult.format,
      isValid: isValidForAuto,
      validationReason,
      termsAcceptedAt,
      autoApprove: isValidForAuto,
    });
    return {
      user: res.profile,
      registration: res.registration,
      autoApproved:
        !res.alreadyApproved && res.registration?.validationStatus === "approved",
      alreadyApproved: res.alreadyApproved,
    };
  }

  // MemoryStore atomic path
  const store = getStore();
  const storedUser = store.users.get(user.id);
  if (!storedUser) throw new AppError("NOT_FOUND", "User not found", 404);
  if (storedUser.status === "banned") {
    throw new AppError("BANNED", "Account is banned", 403);
  }

  let effectiveFingerprint = fingerprint;
  let finalStatus: NicRegistrationRecord["validationStatus"] = "pending_review";
  let finalReason = validationReason;
  let approvalMethod: NicRegistrationRecord["approvalMethod"] = null;
  let reviewedAt: string | null = null;

  if (effectiveFingerprint) {
    const existingOwner = store.nicFingerprints.get(effectiveFingerprint);
    if (existingOwner && existingOwner !== storedUser.id) {
      effectiveFingerprint = null;
      finalStatus = "pending_review";
      finalReason = "duplicate_nic";
    } else if (isValidForAuto) {
      // Release any previous fingerprint held by this user before claiming new one
      for (const [fp, uid] of store.nicFingerprints.entries()) {
        if (uid === storedUser.id && fp !== effectiveFingerprint) {
          store.nicFingerprints.delete(fp);
        }
      }
      store.nicFingerprints.set(effectiveFingerprint, storedUser.id);
      finalStatus = "approved";
      finalReason = "valid";
      approvalMethod = "auto_nic";
      reviewedAt = termsAcceptedAt;
    }
  }

  const existingReg = store.nicRegistrations.get(storedUser.id);
  const reg: NicRegistrationRecord = {
    id: existingReg?.id ?? crypto.randomUUID(),
    userId: storedUser.id,
    nicLast4: nicResult.last4,
    nicFormat: nicResult.format,
    validationStatus: finalStatus,
    validationReason: finalReason,
    approvalMethod,
    termsAcceptedAt: existingReg?.termsAcceptedAt ?? termsAcceptedAt,
    submittedAt: termsAcceptedAt,
    reviewedAt,
    reviewedBy: null,
    updatedAt: termsAcceptedAt,
  };
  store.nicRegistrations.set(storedUser.id, reg);

  if (finalStatus === "approved") {
    storedUser.status =
      storedUser.role === "admin" ? "administrator" : "approved";
    storedUser.approvedAt = storedUser.approvedAt ?? termsAcceptedAt;
    storedUser.updatedAt = termsAcceptedAt;
  }

  recordAudit({
    actorUserId: storedUser.id,
    action:
      finalStatus === "approved"
        ? "registration.auto_approved"
        : "registration.pending_review",
    resource: storedUser.id,
    details: {
      validationStatus: finalStatus,
      validationReason: finalReason,
      nicFormat: nicResult.format,
    },
    ip: null,
    userAgent: null,
  });

  return {
    user: storedUser,
    registration: reg,
    autoApproved: finalStatus === "approved",
    alreadyApproved: false,
  };
}

export function listMemoryRegistrations(
  status: string | undefined,
  query: string | undefined,
  page: number,
  pageSize: number,
): Paginated<AdminRegistrationItem> {
  const store = getStore();
  const q = (query ?? "").trim().toLowerCase();
  const items: AdminRegistrationItem[] = [];

  for (const reg of store.nicRegistrations.values()) {
    if (status && status !== "all" && reg.validationStatus !== status) continue;
    const u = store.users.get(reg.userId);
    if (!u) continue;
    if (
      q &&
      !u.email.toLowerCase().includes(q) &&
      !u.fullName.toLowerCase().includes(q) &&
      !u.id.toLowerCase().includes(q) &&
      !(reg.nicLast4 ?? "").toLowerCase().includes(q)
    ) {
      continue;
    }
    items.push({
      ...reg,
      email: u.email,
      fullName: u.fullName,
      userStatus: u.status,
      userRole: u.role,
    });
  }

  const rank = (s: NicRegistrationRecord["validationStatus"]) =>
    s === "pending_review" ? 0 : s === "correction_requested" ? 1 : 2;
  items.sort((a, b) => {
    const r = rank(a.validationStatus) - rank(b.validationStatus);
    return r !== 0 ? r : b.submittedAt.localeCompare(a.submittedAt);
  });

  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function reviewMemoryRegistration(
  actor: UserProfile,
  targetUserId: string,
  decision: "approve" | "reject" | "request_correction",
  reason?: string,
): { user: UserProfile; registration: NicRegistrationRecord } {
  if (actor.id === targetUserId) {
    throw new AppError("INVALID", "Cannot review your own registration", 400);
  }
  const store = getStore();
  const targetUser = store.users.get(targetUserId);
  if (!targetUser) throw new AppError("NOT_FOUND", "User not found", 404);
  const reg = store.nicRegistrations.get(targetUserId);
  if (!reg) throw new AppError("NOT_FOUND", "Registration not found", 404);

  const now = nowIso();
  const cleanReason = reason?.trim() || null;

  if (decision === "approve") {
    if (targetUser.status === "banned") {
      throw new AppError("INVALID", "Cannot approve a banned account", 400);
    }
    if (reg.validationReason === "duplicate_nic") {
      throw new AppError(
        "DUPLICATE_NIC_CONFLICT",
        "Cannot approve duplicate NIC without resolving ownership conflict",
        400,
      );
    }
    reg.validationStatus = "approved";
    reg.approvalMethod = "manual_admin";
    if (cleanReason) reg.validationReason = cleanReason;
    reg.reviewedAt = now;
    reg.reviewedBy = actor.id;
    reg.updatedAt = now;

    targetUser.status =
      targetUser.role === "admin" ? "administrator" : "approved";
    targetUser.approvedAt = targetUser.approvedAt ?? now;
    targetUser.updatedAt = now;
  } else {
    // Release any fingerprint held by this user when rejected or correction requested
    for (const [fp, uid] of store.nicFingerprints.entries()) {
      if (uid === targetUserId) store.nicFingerprints.delete(fp);
    }
    reg.validationStatus =
      decision === "reject" ? "rejected" : "correction_requested";
    reg.validationReason =
      cleanReason ??
      (decision === "reject"
        ? "Rejected by administrator"
        : "Please correct and resubmit your registration details");
    reg.reviewedAt = now;
    reg.reviewedBy = actor.id;
    reg.updatedAt = now;

    if (targetUser.status !== "banned") {
      targetUser.status = "pending_eligibility";
      targetUser.updatedAt = now;
    }
  }

  recordAudit({
    actorUserId: actor.id,
    action: `registration.${decision}`,
    resource: targetUserId,
    details: { decision, reason: cleanReason },
    ip: null,
    userAgent: null,
  });

  return { user: targetUser, registration: reg };
}
