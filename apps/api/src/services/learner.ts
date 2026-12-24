import { AppError } from "../lib/errors";
import { getStore, publicResourceView, recordAudit } from "../repositories/memory-store";
import * as catalogue from "./catalogue";
import type {
  BugIssueType,
  BugReportStatus,
  LearnerResourceState,
  ResourceComment,
  ResourceRecord,
  ResourceSubmission,
  TechnicalBugReport,
  UserProfile,
} from "../types";

const MAX_COMMENT_LENGTH = 2000;
const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB
const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_VIDEO_MIMES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const ALLOWED_PDF_MIMES = new Set(["application/pdf"]);

function canSeeUnpublished(user: UserProfile | null | undefined): boolean {
  return Boolean(user && user.role === "admin" && user.status === "administrator");
}

function getAccessibleResource(code: string, user: UserProfile | null): ResourceRecord {
  const row = catalogue.findResourceEntity(code);
  if (!row) throw new AppError("NOT_FOUND", "Resource not found", 404);
  if (!canSeeUnpublished(user) && !row.is_published) {
    throw new AppError("NOT_FOUND", "Resource not found", 404);
  }
  return row;
}

function stateKey(userId: string, resourceId: string) {
  return `${userId}:${resourceId}`;
}

export function getResourceState(user: UserProfile, code: string): LearnerResourceState | null {
  const resource = getAccessibleResource(code, user);
  const s = getStore();
  return s.learnerStates.get(stateKey(user.id, resource.resource_id)) ?? null;
}

export function upsertResourceState(
  user: UserProfile,
  code: string,
  patch: {
    isCompleted?: boolean;
    isBookmarked?: boolean;
    resumePositionSeconds?: number;
    resumePage?: number;
    touchOpened?: boolean;
    clientUpdatedAt?: string;
  },
): LearnerResourceState {
  const resource = getAccessibleResource(code, user);
  const s = getStore();
  const key = stateKey(user.id, resource.resource_id);
  const existing = s.learnerStates.get(key);
  const now = new Date().toISOString();

  if (existing && patch.clientUpdatedAt) {
    const incomingTime = Date.parse(patch.clientUpdatedAt);
    const existingTime = Date.parse(existing.updatedAt);
    if (!Number.isNaN(incomingTime) && !Number.isNaN(existingTime) && incomingTime < existingTime) {
      return existing;
    }
  }

  const next: LearnerResourceState = existing
    ? { ...existing }
    : {
        id: crypto.randomUUID(),
        userId: user.id,
        resourceId: resource.resource_id,
        resourceCode: resource.public_resource_code,
        resourceType: resource.resource_type,
        isCompleted: false,
        completedAt: null,
        isBookmarked: false,
        bookmarkedAt: null,
        resumePositionSeconds: 0,
        videoDurationSeconds: null,
        resumePage: 1,
        pdfTotalPages: null,
        lastOpenedAt: now,
        updatedAt: now,
      };

  if (typeof patch.isCompleted === "boolean") {
    next.isCompleted = patch.isCompleted;
    next.completedAt = patch.isCompleted ? now : null;
  }
  if (typeof patch.isBookmarked === "boolean") {
    next.isBookmarked = patch.isBookmarked;
    next.bookmarkedAt = patch.isBookmarked ? now : null;
  }
  if (typeof patch.resumePositionSeconds === "number" && patch.resumePositionSeconds >= 0) {
    next.resumePositionSeconds = Math.floor(patch.resumePositionSeconds);
  }
  if (typeof (patch as { videoDurationSeconds?: number }).videoDurationSeconds === "number" &&
      (patch as { videoDurationSeconds: number }).videoDurationSeconds >= 0) {
    next.videoDurationSeconds = Math.floor((patch as { videoDurationSeconds: number }).videoDurationSeconds);
  }
  if (typeof patch.resumePage === "number" && patch.resumePage >= 1) {
    next.resumePage = Math.floor(patch.resumePage);
  }
  if (typeof (patch as { pdfTotalPages?: number }).pdfTotalPages === "number" &&
      (patch as { pdfTotalPages: number }).pdfTotalPages >= 1) {
    next.pdfTotalPages = Math.floor((patch as { pdfTotalPages: number }).pdfTotalPages);
  }
  if (patch.touchOpened) {
    next.lastOpenedAt = now;
  }
  next.updatedAt = now;

  s.learnerStates.set(key, next);
  return next;
}

export function listContinueLearning(user: UserProfile, limit = 3) {
  const s = getStore();
  const entries = [...s.learnerStates.values()]
    .filter((st) => st.userId === user.id && !st.isCompleted)
    .sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt));

  const items: Array<{ state: LearnerResourceState; resource: ReturnType<typeof publicResourceView> }> = [];
  for (const st of entries) {
    const r = catalogue.findResourceEntity(st.resourceCode);
    if (!r || (!canSeeUnpublished(user) && !r.is_published)) continue;
    items.push({ state: st, resource: publicResourceView(r) });
    if (items.length >= limit) break;
  }
  return items;
}

export function listRecentlyAdded(user: UserProfile | null, limit = 5) {
  const s = getStore();
  const showAll = canSeeUnpublished(user);
  return s.resources
    .filter((r) => showAll || r.is_published)
    .slice(0, limit)
    .map(publicResourceView);
}

export function listHistory(user: UserProfile, page = 1, pageSize = 20) {
  const s = getStore();
  const entries = [...s.learnerStates.values()]
    .filter((st) => st.userId === user.id)
    .sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt));

  const joined = entries
    .map((st) => {
      const r = catalogue.findResourceEntity(st.resourceCode);
      if (!r || (!canSeeUnpublished(user) && !r.is_published)) return null;
      return { state: st, resource: publicResourceView(r) };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const total = joined.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const items = joined.slice((page - 1) * pageSize, page * pageSize);
  return { items, page, pageSize, total, totalPages };
}

export function listBookmarks(user: UserProfile, type?: "video" | "pdf", page = 1, pageSize = 20) {
  const s = getStore();
  const entries = [...s.learnerStates.values()]
    .filter((st) => st.userId === user.id && st.isBookmarked)
    .sort((a, b) => (b.bookmarkedAt ?? b.updatedAt).localeCompare(a.bookmarkedAt ?? a.updatedAt));

  const joined = entries
    .map((st) => {
      const r = catalogue.findResourceEntity(st.resourceCode);
      if (!r || (!canSeeUnpublished(user) && !r.is_published)) return null;
      if (type && r.resource_type !== type) return null;
      return { state: st, resource: publicResourceView(r) };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const total = joined.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const items = joined.slice((page - 1) * pageSize, page * pageSize);
  return { items, page, pageSize, total, totalPages };
}

export function getLearningProgress(user: UserProfile) {
  const s = getStore();
  const showAll = canSeeUnpublished(user);
  const userStates = new Map<string, LearnerResourceState>();
  for (const st of s.learnerStates.values()) {
    if (st.userId === user.id) userStates.set(st.resourceId, st);
  }

  const levelBuckets = new Map<string, { level: string; total: number; completed: number; videos: number; pdfs: number }>();
  const subjectBuckets = new Map<string, {
    level: string;
    collectionSlug: string;
    collectionTitle: string;
    subjectId: string;
    subjectTitle: string;
    total: number;
    completed: number;
    nextResourceCode: string | null;
  }>();

  let totalCompleted = 0;
  for (const r of s.resources) {
    if (!showAll && !r.is_published) continue;
    const lvl = r.jlpt_level || "other";
    const bucket = levelBuckets.get(lvl) ?? { level: lvl, total: 0, completed: 0, videos: 0, pdfs: 0 };
    bucket.total += 1;
    if (r.resource_type === "video") bucket.videos += 1;
    else bucket.pdfs += 1;

    const st = userStates.get(r.resource_id);
    const done = Boolean(st?.isCompleted);
    if (done) {
      bucket.completed += 1;
      totalCompleted += 1;
    }
    levelBuckets.set(lvl, bucket);

    if (r.resource_type === "video") {
      const colSlug = r.course?.slug || r.source_lesson?.course_slug;
      const colTitle = r.course?.title || r.source_lesson?.course_title || colSlug;
      const subId = r.section?.id || r.source_lesson?.section_id || "all";
      const subTitle = r.section?.title || r.source_lesson?.section_title || "All Lessons";
      if (colSlug) {
        const key = `${lvl}:${colSlug}:${subId}`;
        const sb = subjectBuckets.get(key) ?? {
          level: lvl,
          collectionSlug: colSlug,
          collectionTitle: colTitle || colSlug,
          subjectId: subId,
          subjectTitle: subTitle,
          total: 0,
          completed: 0,
          nextResourceCode: null,
        };
        sb.total += 1;
        if (done) sb.completed += 1;
        else if (!sb.nextResourceCode) sb.nextResourceCode = r.public_resource_code;
        subjectBuckets.set(key, sb);
      }
    }
  }

  return {
    totalCompleted,
    byLevel: [...levelBuckets.values()],
    bySubject: [...subjectBuckets.values()].filter((b) => b.completed > 0 || b.total > 0).slice(0, 50),
    states: [...userStates.values()].map((st) => ({
      resourceCode: st.resourceCode,
      isCompleted: st.isCompleted,
      isBookmarked: st.isBookmarked,
      resumePositionSeconds: st.resumePositionSeconds,
      resumePage: st.resumePage,
      lastOpenedAt: st.lastOpenedAt,
    })),
  };
}

export function listResourceComments(user: UserProfile | null, code: string, page = 1, pageSize = 20) {
  const resource = getAccessibleResource(code, user);
  const s = getStore();
  const all = s.comments
    .filter((c) => c.resourceId === resource.resource_id && !c.isDeleted)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const topLevel = all.filter((c) => !c.parentId);
  const repliesByParent = new Map<string, ResourceComment[]>();
  for (const c of all) {
    if (c.parentId) {
      const list = repliesByParent.get(c.parentId) ?? [];
      list.push(c);
      repliesByParent.set(c.parentId, list);
    }
  }

  const total = topLevel.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pagedTop = topLevel.slice((page - 1) * pageSize, page * pageSize);
  const items = pagedTop.map((c) => ({
    ...c,
    replies: repliesByParent.get(c.id) ?? [],
  }));

  return { items, page, pageSize, total, totalPages };
}

export function createResourceComment(user: UserProfile, code: string, body: string, parentId?: string | null) {
  const resource = getAccessibleResource(code, user);
  const trimmed = body.trim();
  if (!trimmed || trimmed.length > MAX_COMMENT_LENGTH) {
    throw new AppError("VALIDATION", `Comment must be between 1 and ${MAX_COMMENT_LENGTH} characters`, 400);
  }
  const s = getStore();
  if (parentId) {
    const parent = s.comments.find((c) => c.id === parentId && !c.isDeleted);
    if (!parent || parent.resourceId !== resource.resource_id) {
      throw new AppError("VALIDATION", "Parent comment not found for this resource", 400);
    }
  }
  const now = new Date().toISOString();
  const comment: ResourceComment = {
    id: crypto.randomUUID(),
    resourceId: resource.resource_id,
    resourceCode: resource.public_resource_code,
    userId: user.id,
    authorName: user.fullName || "Learner",
    parentId: parentId ?? null,
    body: trimmed,
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };
  s.comments.push(comment);
  return comment;
}

export function updateResourceComment(user: UserProfile, commentId: string, body: string) {
  const trimmed = body.trim();
  if (!trimmed || trimmed.length > MAX_COMMENT_LENGTH) {
    throw new AppError("VALIDATION", `Comment must be between 1 and ${MAX_COMMENT_LENGTH} characters`, 400);
  }
  const s = getStore();
  const comment = s.comments.find((c) => c.id === commentId && !c.isDeleted);
  if (!comment) throw new AppError("NOT_FOUND", "Comment not found", 404);
  if (comment.userId !== user.id) {
    throw new AppError("FORBIDDEN", "You can only edit your own comments", 403);
  }
  comment.body = trimmed;
  comment.updatedAt = new Date().toISOString();
  return comment;
}

export function deleteResourceComment(user: UserProfile, commentId: string) {
  const s = getStore();
  const comment = s.comments.find((c) => c.id === commentId && !c.isDeleted);
  if (!comment) throw new AppError("NOT_FOUND", "Comment not found", 404);
  const isAdmin = user.role === "admin" && user.status === "administrator";
  if (comment.userId !== user.id && !isAdmin) {
    throw new AppError("FORBIDDEN", "You cannot delete this comment", 403);
  }
  comment.isDeleted = true;
  comment.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function listMyComments(user: UserProfile, page = 1, pageSize = 20) {
  const s = getStore();
  const mine = s.comments
    .filter((c) => c.userId === user.id && !c.isDeleted)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => {
      const r = catalogue.findResourceEntity(c.resourceCode);
      if (!r || (!canSeeUnpublished(user) && !r.is_published)) return null;
      return { comment: c, resource: publicResourceView(r) };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const total = mine.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { items: mine.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total, totalPages };
}

export function createBugReport(
  user: UserProfile,
  code: string,
  input: { issueType: BugIssueType; details: string; playbackTimeSeconds?: number | null; pdfPage?: number | null },
) {
  const resource = getAccessibleResource(code, user);
  const details = input.details.trim();
  if (details.length < 3 || details.length > 2000) {
    throw new AppError("VALIDATION", "Please provide technical details (3–2000 characters)", 400);
  }
  const s = getStore();
  const now = new Date().toISOString();
  const report: TechnicalBugReport = {
    id: crypto.randomUUID(),
    resourceId: resource.resource_id,
    resourceCode: resource.public_resource_code,
    resourceTitle: resource.japanese_title || resource.english_title || resource.public_resource_code,
    resourceType: resource.resource_type,
    resourceLevel: resource.jlpt_level,
    userId: user.id,
    issueType: input.issueType,
    details,
    playbackTimeSeconds: input.playbackTimeSeconds ?? null,
    pdfPage: input.pdfPage ?? null,
    status: "open",
    adminNote: null,
    createdAt: now,
    updatedAt: now,
  };
  s.bugReports.unshift(report);
  recordAudit({
    actorUserId: user.id,
    action: "bug_report.created",
    resource: resource.public_resource_code,
    details: { issueType: input.issueType, reportId: report.id },
    ip: null,
    userAgent: null,
  });
  return report;
}

export function listAdminBugReports(
  status?: BugReportStatus | "all",
  page = 1,
  pageSize = 20,
  issueType?: BugIssueType | "all",
) {
  const s = getStore();
  const filtered = s.bugReports.filter(
    (r) => (!status || status === "all" || r.status === status) &&
      (!issueType || issueType === "all" || r.issueType === issueType),
  );
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { items: filtered.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total, totalPages };
}

export function updateAdminBugReport(admin: UserProfile, id: string, status: BugReportStatus, adminNote?: string | null) {
  const s = getStore();
  const report = s.bugReports.find((r) => r.id === id);
  if (!report) throw new AppError("NOT_FOUND", "Bug report not found", 404);
  report.status = status;
  if (adminNote !== undefined) report.adminNote = adminNote;
  report.updatedAt = new Date().toISOString();
  recordAudit({
    actorUserId: admin.id,
    action: "bug_report.updated",
    resource: report.resourceCode,
    details: { reportId: id, status },
    ip: null,
    userAgent: null,
  });
  return report;
}

export function createSubmission(
  user: UserProfile,
  input: {
    resourceType: "video" | "pdf";
    title: string;
    jlptLevel: "N1" | "N2" | "N3" | "N4" | "N5" | "other";
    collectionName?: string | null;
    subjectName?: string | null;
    description?: string | null;
    sourceRights: string;
    permissionConfirmed: boolean;
    filename: string;
    mimeType: string;
    sizeBytes: number;
  },
) {
  if (!input.permissionConfirmed) {
    throw new AppError("VALIDATION", "You must confirm permission to share this file", 400);
  }
  const allowedMimes = input.resourceType === "video" ? ALLOWED_VIDEO_MIMES : ALLOWED_PDF_MIMES;
  const maxBytes = input.resourceType === "video" ? MAX_VIDEO_BYTES : MAX_PDF_BYTES;
  if (!allowedMimes.has(input.mimeType)) {
    throw new AppError("VALIDATION", `Unsupported ${input.resourceType} file type`, 400);
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
    throw new AppError("VALIDATION", `File size exceeds the allowed limit`, 400);
  }
  const s = getStore();
  const now = new Date().toISOString();
  const sub: ResourceSubmission = {
    id: crypto.randomUUID(),
    userId: user.id,
    authorName: user.fullName,
    resourceType: input.resourceType,
    title: input.title.trim(),
    jlptLevel: input.jlptLevel,
    collectionName: input.collectionName?.trim() || null,
    subjectName: input.subjectName?.trim() || null,
    description: input.description?.trim() || null,
    sourceRights: input.sourceRights.trim(),
    permissionConfirmed: true,
    filename: input.filename.trim(),
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    uploadStatus: "pending_upload",
    storageProvider: null,
    uploadedAt: null,
    status: "pending_review",
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  s.submissions.unshift(sub);
  recordAudit({
    actorUserId: user.id,
    action: "submission.created",
    resource: sub.id,
    details: { resourceType: sub.resourceType, jlptLevel: sub.jlptLevel },
    ip: null,
    userAgent: null,
  });
  return sub;
}

export function listMySubmissions(user: UserProfile, page = 1, pageSize = 20) {
  const s = getStore();
  const mine = s.submissions.filter((sub) => sub.userId === user.id);
  const total = mine.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { items: mine.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total, totalPages };
}

export function getSubmissionById(id: string): (ResourceSubmission & { storageKey?: string | null }) | null {
  const s = getStore();
  return s.submissions.find((sub) => sub.id === id) ?? null;
}

export function completeSubmissionUpload(
  user: UserProfile,
  id: string,
  uploadStatus: "pending_upload" | "uploaded" | "upload_failed",
  storageProvider?: string | null,
  storageKey?: string | null,
  sizeBytes?: number,
) {
  const s = getStore();
  const sub = s.submissions.find((x) => x.id === id) as (ResourceSubmission & { storageKey?: string | null }) | undefined;
  if (!sub) throw new AppError("NOT_FOUND", "Submission not found", 404);
  if (sub.userId !== user.id) {
    throw new AppError("FORBIDDEN", "You can only update your own submission upload", 403);
  }
  const now = new Date().toISOString();
  sub.uploadStatus = uploadStatus;
  if (storageProvider !== undefined) sub.storageProvider = storageProvider;
  if (storageKey !== undefined) sub.storageKey = storageKey;
  if (typeof sizeBytes === "number" && sizeBytes > 0) sub.sizeBytes = sizeBytes;
  if (uploadStatus === "uploaded") sub.uploadedAt = now;
  sub.updatedAt = now;
  return sub;
}

export function deleteSubmission(user: UserProfile, id: string): boolean {
  const s = getStore();
  const idx = s.submissions.findIndex(
    (x) => x.id === id && x.userId === user.id && (x.uploadStatus === "pending_upload" || x.uploadStatus === "upload_failed"),
  );
  if (idx === -1) return false;
  s.submissions.splice(idx, 1);
  return true;
}

export function listAdminSubmissions(status?: ResourceSubmission["status"] | "all", page = 1, pageSize = 20) {
  const s = getStore();
  const filtered = s.submissions.filter((sub) => !status || status === "all" || sub.status === status);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { items: filtered.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total, totalPages };
}

export function reviewAdminSubmission(
  admin: UserProfile,
  id: string,
  decision: "approve" | "reject",
  reviewNote?: string | null,
) {
  const s = getStore();
  const sub = s.submissions.find((x) => x.id === id);
  if (!sub) throw new AppError("NOT_FOUND", "Submission not found", 404);
  if (decision === "reject" && (!reviewNote || !reviewNote.trim())) {
    throw new AppError("VALIDATION", "Please provide a reason when rejecting a submission", 400);
  }
  if (decision === "approve" && sub.uploadStatus !== "uploaded") {
    throw new AppError("VALIDATION", "Cannot approve a submission whose file has not been uploaded", 400);
  }
  const now = new Date().toISOString();
  // Approval does NOT auto-publish
  sub.status = decision === "approve" ? "approved" : "rejected";
  sub.reviewNote = reviewNote?.trim() || null;
  sub.reviewedBy = admin.id;
  sub.reviewedAt = now;
  sub.updatedAt = now;
  recordAudit({
    actorUserId: admin.id,
    action: `submission.${decision}`,
    resource: sub.id,
    details: { status: sub.status },
    ip: null,
    userAgent: null,
  });
  return sub;
}

export function updateProfileName(user: UserProfile, fullName: string) {
  const trimmed = fullName.trim();
  if (trimmed.length < 2 || trimmed.length > 80) {
    throw new AppError("VALIDATION", "Display name must be between 2 and 80 characters", 400);
  }
  const s = getStore();
  const existing = s.users.get(user.id);
  if (existing) {
    existing.fullName = trimmed;
    existing.updatedAt = new Date().toISOString();
    return existing;
  }
  return { ...user, fullName: trimmed };
}
