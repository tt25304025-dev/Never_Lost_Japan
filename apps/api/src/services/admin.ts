import { getStore } from "../repositories/memory-store";
import type { ResourceRecord } from "../types";
import { tokyoDateString } from "../lib/normalize";
import type { AppEnv } from "../lib/env";
import { publicResourceView } from "../repositories/memory-store";

export function getStatistics(env: AppEnv) {
  const store = getStore();
  const today = tokyoDateString(new Date(), env.REPORTING_TIMEZONE);
  const activeUserIds = new Set(
    store.dailyActivity
      .filter((e) => e.reportingDateTokyo === today)
      .map((e) => e.userId),
  );
  const videoOpensToday = store.videoOpens.filter(
    (e) => e.reportingDateTokyo === today,
  ).length;
  const resources = store.resources;
  return {
    reportingTimezone: env.REPORTING_TIMEZONE,
    reportingDate: today,
    totalUsers: store.users.size,
    pendingUsers: [...store.users.values()].filter((u) => u.status === "pending_eligibility" || u.status === "authenticated").length,
    approvedUsers: [...store.users.values()].filter((u) => u.status === "approved" || u.status === "administrator").length,
    bannedUsers: [...store.users.values()].filter((u) => u.status === "banned").length,
    dailyActiveUsers: activeUserIds.size,
    authorizedVideoOpensToday: videoOpensToday,
    authorizedVideoOpensTotal: store.videoOpens.length,
    registrations: {
      total: store.nicRegistrations.size,
      autoApproved: [...store.nicRegistrations.values()].filter(
        (r) => r.validationStatus === "approved" && r.approvalMethod === "auto_nic",
      ).length,
      manualApproved: [...store.nicRegistrations.values()].filter(
        (r) => r.validationStatus === "approved" && r.approvalMethod === "manual_admin",
      ).length,
      pendingReview: [...store.nicRegistrations.values()].filter(
        (r) => r.validationStatus === "pending_review",
      ).length,
      rejected: [...store.nicRegistrations.values()].filter(
        (r) => r.validationStatus === "rejected",
      ).length,
      correctionRequested: [...store.nicRegistrations.values()].filter(
        (r) => r.validationStatus === "correction_requested",
      ).length,
    },
    resources: {
      total: resources.length,
      videos: resources.filter((r) => r.resource_type === "video").length,
      pdfs: resources.filter((r) => r.resource_type === "pdf").length,
      published: resources.filter((r) => r.is_published).length,
      pendingReview: resources.filter((r) => r.review_status === "pending_review")
        .length,
      publicationEligible: resources.filter((r) => r.publication_eligible).length,
    },
    eligibleGoogleAccounts: store.eligibleAccounts.size,
    note: "authorizedVideoOpens counts access grants, not completed watch sessions or duration",
  };
}

export function listAdminResources(page: number, pageSize: number, q?: string,
  filters: { type?: string; level?: string; category?: string } = {}) {
  const store = getStore();
  let rows = store.resources.filter((row) =>
    (!filters.type || row.resource_type === filters.type) &&
    (!filters.level || row.jlpt_level === filters.level || row.jlpt_levels.includes(filters.level)) &&
    (!filters.category || row.category === filters.category)
  );
  const query = (q || "").toLowerCase().trim();
  if (query) {
    rows = rows.filter(
      (r) =>
        r.public_resource_code.toLowerCase().includes(query) ||
        (r.japanese_title || "").toLowerCase().includes(query) ||
        (r.english_title || "").toLowerCase().includes(query),
    );
  }
  const total = rows.length;
  const start = (page - 1) * pageSize;
  return {
    items: rows.slice(start, start + pageSize).map(adminResourceView),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function adminResourceView(r: ResourceRecord) {
  return {
    ...publicResourceView(r),
    has_storage_ref: r.has_storage_ref,
    repair_on_open: r.source_lesson?.repair_on_open ?? null,
    has_open_error: Boolean(r.source_lesson?.open_error || r.source_lesson?.has_open_error),
    pdf_open_status: r.source_lesson?.pdf_open_status ?? null,
  };
}

export function listAudit(page: number, pageSize: number) {
  const store = getStore();
  const total = store.audit.length;
  const start = (page - 1) * pageSize;
  return {
    items: store.audit.slice(start, start + pageSize),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export function listEligibleAccounts() {
  return [...getStore().eligibleAccounts.values()].sort((a, b) =>
    a.email.localeCompare(b.email),
  );
}
