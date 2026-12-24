import type {
  AuditEvent,
  DailyActivityEvent,
  EligibleGoogleAccount,
  LearnerResourceState,
  NicRegistrationRecord,
  ResourceComment,
  ResourceRecord,
  ResourceSubmission,
  TechnicalBugReport,
  UserProfile,
  VideoOpenEvent,
} from "../types";
import { buildNormalizedTerms, compactNormalized, normalizeSearchText, tokyoDateString } from "../lib/normalize";

export interface MemoryStore {
  resources: ResourceRecord[];
  searchTerms: Map<string, string[]>;
  users: Map<string, UserProfile>;
  usersByEmail: Map<string, string>;
  eligibleAccounts: Map<string, EligibleGoogleAccount>;
  audit: AuditEvent[];
  dailyActivity: DailyActivityEvent[];
  videoOpens: VideoOpenEvent[];
  nicRegistrations: Map<string, NicRegistrationRecord>;
  nicFingerprints: Map<string, string>; // fingerprint -> userId
  learnerStates: Map<string, LearnerResourceState>; // `${userId}:${resourceId}`
  comments: ResourceComment[];
  bugReports: TechnicalBugReport[];
  submissions: ResourceSubmission[];
}

let store: MemoryStore | null = null;

function indexResource(r: ResourceRecord): string[] {
  return buildNormalizedTerms([
    r.japanese_title,
    r.english_title,
    r.public_resource_code,
    r.jlpt_level,
    r.category,
    r.subcategory,
    r.course?.slug,
    r.course?.title,
    r.source_lesson?.source_lesson_id != null
      ? String(r.source_lesson.source_lesson_id)
      : null,
    ...r.search_aliases,
  ]);
}

export function createEmptyStore(): MemoryStore {
  return {
    resources: [],
    searchTerms: new Map(),
    users: new Map(),
    usersByEmail: new Map(),
    eligibleAccounts: new Map(),
    audit: [],
    dailyActivity: [],
    videoOpens: [],
    nicRegistrations: new Map(),
    nicFingerprints: new Map(),
    learnerStates: new Map(),
    comments: [],
    bugReports: [],
    submissions: [],
  };
}

export function seedStore(
  resources: ResourceRecord[],
  seedUsers: UserProfile[] = [],
): MemoryStore {
  const next = createEmptyStore();
  next.resources = resources;
  for (const r of resources) {
    next.searchTerms.set(r.resource_id, indexResource(r));
  }
  for (const u of seedUsers) {
    next.users.set(u.id, u);
    next.usersByEmail.set(u.email.toLowerCase(), u.id);
  }
  // Default eligible admin email for synthetic demos
  next.eligibleAccounts.set("admin@neverlost.local", {
    id: "elig-admin",
    email: "admin@neverlost.local",
    note: "Synthetic admin allowlist",
    createdAt: new Date().toISOString(),
    createdBy: null,
  });
  store = next;
  return next;
}

export function getStore(): MemoryStore {
  if (!store) {
    throw new Error("Memory store not initialized");
  }
  return store;
}

export function resetStoreForTests(resources: ResourceRecord[], users: UserProfile[] = []) {
  return seedStore(resources, users);
}

export function searchPublished(
  query: string,
  opts: {
    page: number;
    pageSize: number;
    type?: string;
    level?: string;
    category?: string;
    subcategory?: string;
    course?: string;
    onlyPublished: boolean;
  },
) {
  const s = getStore();
  const q = normalizeSearchText(query);
  const qc = compactNormalized(query);
  const filtered = s.resources.filter((r) => {
    if (opts.onlyPublished && !r.is_published) return false;
    if (opts.type && r.resource_type !== opts.type) return false;
    if (opts.level) {
      if (opts.level === "other") {
        if (r.jlpt_level || (r.jlpt_levels && r.jlpt_levels.length > 0)) return false;
      } else if (r.jlpt_level !== opts.level && !r.jlpt_levels.includes(opts.level)) {
        return false;
      }
    }
    if (opts.category && r.category !== opts.category) return false;
    if (opts.subcategory && r.subcategory !== opts.subcategory) return false;
    if (opts.course && r.course?.slug !== opts.course && r.source_lesson?.course_slug !== opts.course) return false;
    if (!q) return true;
    const terms = s.searchTerms.get(r.resource_id) || [];
    return terms.some((t) => t.includes(q) || t.includes(qc));
  });
  const total = filtered.length;
  const start = (opts.page - 1) * opts.pageSize;
  const items = filtered.slice(start, start + opts.pageSize);
  return {
    items,
    page: opts.page,
    pageSize: opts.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / opts.pageSize)),
  };
}

export function syntheticDownloadAvailable(resource: ResourceRecord) {
  return resource.download_allowed === true &&
    resource.is_published && resource.publication_eligible &&
    resource.distribution_rights_status === "verified_approved" && resource.review_status !== "pending_review";
}

export function publicResourceView(r: ResourceRecord) {
  return {
    resource_id: r.resource_id,
    public_resource_code: r.public_resource_code,
    resource_type: r.resource_type,
    japanese_title: r.japanese_title,
    english_title: r.english_title,
    search_aliases: r.search_aliases,
    jlpt_level: r.jlpt_level,
    jlpt_levels: r.jlpt_levels,
    category: r.category,
    subcategory: r.subcategory,
    course: r.course,
    section: r.section,
    teaching_order: r.teaching_order,
    title_confidence: r.title_confidence,
    review_status: r.review_status,
    distribution_rights_status: r.distribution_rights_status,
    publication_eligible: r.publication_eligible,
    is_published: r.is_published,
    download_available: syntheticDownloadAvailable(r),
    storage_provider: r.storage_provider === "synthetic" ? "synthetic" : r.storage_provider,
    // Explicitly omit private storage references
  };
}

export function recordAudit(
  partial: Omit<AuditEvent, "id" | "createdAt"> & { id?: string; createdAt?: string },
) {
  const s = getStore();
  const event: AuditEvent = {
    id: partial.id ?? crypto.randomUUID(),
    createdAt: partial.createdAt ?? new Date().toISOString(),
    actorUserId: partial.actorUserId,
    action: partial.action,
    resource: partial.resource,
    details: partial.details,
    ip: partial.ip,
    userAgent: partial.userAgent,
  };
  s.audit.unshift(event);
  return event;
}

export function recordDailyActivity(userId: string, eventType: string, timeZone: string) {
  const s = getStore();
  const now = new Date();
  const event: DailyActivityEvent = {
    id: crypto.randomUUID(),
    userId,
    eventType,
    occurredAt: now.toISOString(),
    reportingDateTokyo: tokyoDateString(now, timeZone),
  };
  s.dailyActivity.push(event);
  return event;
}

export function recordVideoOpen(
  userId: string,
  resourceId: string,
  resourceCode: string,
  timeZone: string,
) {
  const s = getStore();
  const now = new Date();
  const event: VideoOpenEvent = {
    id: crypto.randomUUID(),
    userId,
    resourceId,
    resourceCode,
    occurredAt: now.toISOString(),
    reportingDateTokyo: tokyoDateString(now, timeZone),
  };
  s.videoOpens.push(event);
  return event;
}
