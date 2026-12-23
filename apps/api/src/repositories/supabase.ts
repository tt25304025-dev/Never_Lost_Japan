import { createClient } from "@supabase/supabase-js";
import { AppError } from "../lib/errors";
import type { AppEnv } from "../lib/env";
import { buildNormalizedTerms, tokyoDateString } from "../lib/normalize";
import type { AdminRegistrationItem, AuditEvent, EligibleGoogleAccount, MediaAccessResult, MediaOperation, NicRegistrationRecord, Paginated, ResourceRecord, UserProfile } from "../types";

type ProfileRow = {
  id: string; email: string; full_name: string; role: UserProfile["role"];
  status: UserProfile["status"]; google_sub: string | null; created_at: string;
  updated_at: string; banned_at: string | null; banned_reason: string | null; approved_at: string | null;
};

function profile(row: ProfileRow): UserProfile {
  return {
    id: row.id, email: row.email, fullName: row.full_name, role: row.role, status: row.status,
    googleSub: row.google_sub, createdAt: row.created_at, updatedAt: row.updated_at,
    bannedAt: row.banned_at, bannedReason: row.banned_reason, approvedAt: row.approved_at,
  };
}

type EligibleRow = {
  id: string; email: string; note: string | null; created_at: string; created_by: string | null;
};

function eligible(row: EligibleRow): EligibleGoogleAccount {
  return { id: row.id, email: row.email, note: row.note, createdAt: row.created_at, createdBy: row.created_by };
}

export function paginated<T>(items: T[], total: number, page: number, pageSize: number): Paginated<T> {
  return { items, page, pageSize, total, totalPages: pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 0 };
}

export class SupabaseRepository {
  private readonly db;
  private readonly auth;

  constructor(private readonly env: AppEnv) {
    const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
    this.db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth });
    this.auth = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth }).auth;
  }

  private async rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.db.rpc(name, args);
    if (error?.code === "PT400") throw new AppError("INVALID", error.message, 400);
    if (error?.code === "PT403") throw new AppError("FORBIDDEN", error.message, 403);
    if (error?.code === "PT404") throw new AppError("NOT_FOUND", "Record not found", 404);
    if (error?.code === "23505" && name === "nl_profile") {
      throw new AppError("IDENTITY_CONFLICT", "Account identity conflicts with an existing profile", 403);
    }
    if (error) throw new AppError("DATABASE_UNAVAILABLE", "Database request failed", 503);
    return data as T;
  }

  async resolveUser(authorization?: string): Promise<UserProfile | null> {
    if (!authorization) return null;
    const bearer = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(authorization);
    if (!bearer) throw new AppError("UNAUTHORIZED", "Invalid bearer token", 401);
    const { data, error } = await this.auth.getUser(bearer[1]);
    if (error && (!error.status || error.status >= 500)) {
      throw new AppError("AUTH_UNAVAILABLE", "Authentication service unavailable", 503);
    }
    if (error || !data.user) throw new AppError("UNAUTHORIZED", "Invalid or expired session", 401);

    const user = data.user;
    const email = user.email?.toLowerCase();
    const google = user.identities?.find((identity) =>
      identity.provider === "google" &&
      identity.identity_data?.email_verified === true &&
      typeof identity.identity_data.email === "string" &&
      identity.identity_data.email.toLowerCase() === email
    );
    if (!email || !user.email_confirmed_at || !google) {
      throw new AppError("GOOGLE_REQUIRED", "A verified Google account is required", 403);
    }
    const name = user.user_metadata?.full_name ?? user.user_metadata?.name;
    return profile(await this.rpc<ProfileRow>("nl_profile", {
      subject: user.id,
      account_email: email,
      account_name: typeof name === "string" && name.trim() ? name.trim().slice(0, 200) : email.split("@")[0],
      google_sub_id: google.id,
      active_day: this.day(),
    }));
  }

  private day() {
    return tokyoDateString(new Date(), this.env.REPORTING_TIMEZONE);
  }

  async resources(options: {
    page: number; pageSize: number; publishedOnly: boolean; q?: string;
    type?: string; level?: string; category?: string; subcategory?: string; code?: string; courseSlug?: string;
  }) {
    const result = await this.rpc<{ items: ResourceRecord[]; total: number }>(options.subcategory ? "nl_catalogue_subcategory" : "nl_catalogue", {
      visible_only: options.publishedOnly,
      kind: options.type ?? null,
      level: options.level ?? null,
      category_filter: options.category ?? null,
      ...(options.subcategory ? { subcategory_filter: options.subcategory } : {}),
      code: options.code ?? null,
      terms: buildNormalizedTerms([options.q]),
      course_slug: options.courseSlug ?? null,
      page_offset: (options.page - 1) * options.pageSize,
      page_limit: options.pageSize,
    });
    return paginated(result.items, result.total, options.page, options.pageSize);
  }

  async resourceFilters(type?: string, publishedOnly = true) {
    if (publishedOnly) {
      return this.rpc("nl_resource_filters", { kind: type ?? null });
    }
    try {
      return await this.rpc("nl_resource_filters_scoped", { kind: type ?? null, visible_only: false });
    } catch (error) {
      if (error instanceof AppError && error.code === "DATABASE_UNAVAILABLE") {
        return this.rpc("nl_resource_filters", { kind: type ?? null });
      }
      throw error;
    }
  }

  async catalogueCounts() {
    const { total } = await this.resources({ page: 1, pageSize: 0, publishedOnly: false });
    const published = await this.resources({ page: 1, pageSize: 0, publishedOnly: true });
    return { total, published: published.total };
  }

  async users(q: string, page: number, pageSize: number) {
    const start = (page - 1) * pageSize;
    const result = await this.rpc<{ items: ProfileRow[]; total: number }>("nl_users", {
      search: q.trim().toLowerCase(), page_offset: start, page_limit: pageSize,
    });
    return paginated(result.items.map(profile), result.total, page, pageSize);
  }

  private change<T>(actor: string, operation: string, target: string, input = {}) {
    return this.rpc<T>("nl_admin_change", { actor, operation, target, input });
  }

  async patchStatus(actor: string, id: string, status: string, reason?: string) {
    return profile(await this.change<ProfileRow>(actor, "user.status", id, { status, reason }));
  }

  setPublication(actor: string, code: string, is_published: boolean) {
    return this.change<ResourceRecord>(actor, "resource.publication", code, { is_published });
  }

  bulkPublishRightsClearedVideos(actor: string) {
    return this.rpc<{ publishedCount: number }>("nl_bulk_publish_rights_cleared_videos", { actor });
  }

  async eligibleAccounts() {
    return (await this.rpc<EligibleRow[]>("nl_eligible_accounts", {})).map(eligible);
  }

  async upsertEligible(actor: string, email: string, note: string | null) {
    return eligible(await this.change<EligibleRow>(actor, "eligible_account.upsert", email.toLowerCase(), { note }));
  }

  removeEligible(actor: string, email: string) {
    return this.change<boolean>(actor, "eligible_account.remove", email.toLowerCase());
  }

  async audit(page: number, pageSize: number) {
    const start = (page - 1) * pageSize;
    const result = await this.rpc<{ items: AuditEvent[]; total: number }>("nl_audit", {
      page_offset: start, page_limit: pageSize,
    });
    return paginated(result.items, result.total, page, pageSize);
  }

  async statistics() {
    const reportingDate = this.day();
    return {
      ...await this.rpc<Record<string, unknown>>("nl_statistics", { day: reportingDate }),
      reportingDate,
      reportingTimezone: this.env.REPORTING_TIMEZONE,
      note: "authorizedVideoOpens counts access grants",
    };
  }

  async privateStorage(resourceId: string) {
    return this.rpc<Record<string, unknown> | null>("nl_private_storage", { target: resourceId });
  }

  async accountById(id: string) {
    const { data, error } = await this.db
      .from("profiles")
      .select("id, email, full_name, role, status, google_sub, created_at, updated_at, banned_at, banned_reason, approved_at")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new AppError("DATABASE_UNAVAILABLE", "Database request failed", 503);
    return data ? profile(data as ProfileRow) : null;
  }

  async recordMedia(actor: string, code: string, op: MediaOperation, result: MediaAccessResult) {
    await this.rpc("nl_record_media", {
      actor, code, op, granted: result.allowed, provider: result.provider ?? null, day: this.day(),
    });
  }

  async myRegistration(userId: string) {
    return this.rpc<NicRegistrationRecord | null>("nl_my_registration", { p_user_id: userId });
  }

  async registerNic(args: {
    userId: string;
    nicFingerprint: string | null;
    nicLast4: string | null;
    nicFormat: string;
    isValid: boolean;
    validationReason: string;
    termsAcceptedAt: string;
    autoApprove: boolean;
  }) {
    const raw = await this.rpc<{ profile: ProfileRow; registration: Record<string, unknown> | null; alreadyApproved: boolean }>(
      "nl_register_nic",
      {
        p_user_id: args.userId,
        p_nic_fingerprint: args.nicFingerprint,
        p_nic_last4: args.nicLast4,
        p_nic_format: args.nicFormat,
        p_is_valid: args.isValid,
        p_validation_reason: args.validationReason,
        p_terms_accepted_at: args.termsAcceptedAt,
        p_auto_approve: args.autoApprove,
      },
    );
    const reg = raw.registration ? mapRegistrationRow(raw.registration) : null;
    return { profile: profile(raw.profile), registration: reg, alreadyApproved: raw.alreadyApproved };
  }

  async adminRegistrations(status: string | undefined, search: string, page: number, pageSize: number) {
    const start = (page - 1) * pageSize;
    const result = await this.rpc<{ items: AdminRegistrationItem[]; total: number }>("nl_admin_registrations", {
      p_status: status ?? null,
      p_search: search.trim(),
      p_page_offset: start,
      p_page_limit: pageSize,
    });
    return paginated(result.items, result.total, page, pageSize);
  }

  async reviewRegistration(actor: string, targetUserId: string, decision: string, reason?: string) {
    const raw = await this.rpc<{ profile: ProfileRow; registration: Record<string, unknown> }>(
      "nl_admin_review_registration",
      {
        p_actor: actor,
        p_target_user_id: targetUserId,
        p_decision: decision,
        p_reason: reason ?? null,
      },
    );
    return { user: profile(raw.profile), registration: mapRegistrationRow(raw.registration) };
  }
}

function mapRegistrationRow(row: Record<string, unknown>): NicRegistrationRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id ?? row.userId),
    nicLast4: (row.nic_last4 ?? row.nicLast4 ?? null) as string | null,
    nicFormat: (row.nic_format ?? row.nicFormat ?? null) as NicRegistrationRecord["nicFormat"],
    validationStatus: (row.validation_status ?? row.validationStatus) as NicRegistrationRecord["validationStatus"],
    validationReason: (row.validation_reason ?? row.validationReason ?? null) as string | null,
    approvalMethod: (row.approval_method ?? row.approvalMethod ?? null) as NicRegistrationRecord["approvalMethod"],
    termsAcceptedAt: (row.terms_accepted_at ?? row.termsAcceptedAt ?? null) as string | null,
    submittedAt: String(row.submitted_at ?? row.submittedAt),
    reviewedAt: (row.reviewed_at ?? row.reviewedAt ?? null) as string | null,
    reviewedBy: (row.reviewed_by ?? row.reviewedBy ?? null) as string | null,
    updatedAt: String(row.updated_at ?? row.updatedAt),
  };
}
