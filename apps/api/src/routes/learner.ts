import { Hono } from "hono";
import { z } from "zod";
import type { Context } from "hono";
import type { WorkerBindings } from "../lib/env";
import type { AppVariables } from "../middleware/security";
import { AppError } from "../lib/errors";
import { assertAdmin, assertApproved } from "../services/auth";
import { paginationSchema } from "../schemas/common";
import { isAdminPreviewUser } from "../media/pilot-access";
import { buildSubmissionStorageKey, getUploadStorage } from "../media/upload-storage";
import * as learner from "../services/learner";
import type { SupabaseRepository } from "../repositories/supabase";

const resourceCode = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);

const statePatchSchema = z.object({
  isCompleted: z.boolean().optional(),
  isBookmarked: z.boolean().optional(),
  resumePositionSeconds: z.number().min(0).max(86400).optional(),
  videoDurationSeconds: z.number().min(0).max(86400).optional(),
  resumePage: z.number().int().min(1).max(10000).optional(),
  pdfTotalPages: z.number().int().min(1).max(10000).optional(),
  touchOpened: z.boolean().optional(),
  clientUpdatedAt: z.string().max(64).optional(),
});

const commentBodySchema = z.object({
  body: z.string().min(1).max(2000),
  parentId: z.string().uuid().nullable().optional(),
});

const bugReportSchema = z.object({
  issueType: z.enum([
    "video_wont_play",
    "pdf_wont_open",
    "audio_missing",
    "buffering",
    "wrong_or_missing_file",
    "unreadable_page",
    "other",
  ]),
  details: z.string().min(3).max(2000),
  playbackTimeSeconds: z.number().int().min(0).max(86400).nullable().optional(),
  pdfPage: z.number().int().min(1).max(10000).nullable().optional(),
});

const submissionSchema = z.object({
  resourceType: z.enum(["video", "pdf"]),
  title: z.string().min(2).max(200),
  jlptLevel: z.enum(["N1", "N2", "N3", "N4", "N5", "other"]),
  collectionName: z.string().max(120).nullable().optional(),
  subjectName: z.string().max(120).nullable().optional(),
  description: z.string().max(1000).nullable().optional(),
  sourceRights: z.string().min(2).max(500),
  permissionConfirmed: z.boolean(),
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(3).max(120),
  sizeBytes: z.number().int().positive(),
});

function getRepo(c: Context<{ Bindings: WorkerBindings; Variables: AppVariables }>): SupabaseRepository | undefined {
  const repo = c.get("repository");
  if (!repo && c.get("env").AUTH_MODE === "supabase") {
    throw new AppError("DATABASE_UNAVAILABLE", "Persistent repository is required in supabase mode", 503);
  }
  return repo;
}

function includeUnpublished(c: Context<{ Bindings: WorkerBindings; Variables: AppVariables }>): boolean {
  return Boolean(c.get("env").DEV_EXPOSE_CATALOGUE_METADATA || isAdminPreviewUser(c.get("user")));
}

export const learnerRoutes = new Hono<{ Bindings: WorkerBindings; Variables: AppVariables }>();

// Profile display name update
learnerRoutes.patch("/me", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: { code: "UNAUTHORIZED", message: "Authentication required" } }, 401);
  const body = z.object({ fullName: z.string().min(2).max(80) }).parse(await c.req.json());
  const repo = getRepo(c);
  const updated = repo
    ? await repo.updateProfileName(user.id, body.fullName)
    : learner.updateProfileName(user, body.fullName);
  return c.json({ user: updated });
});

// Home Continue Learning & Recently Added
learnerRoutes.get("/learner/continue", async (c) => {
  const user = c.get("user");
  const repo = getRepo(c);
  const showAll = includeUnpublished(c);
  if (!user || (user.status !== "approved" && user.status !== "administrator")) {
    const recent = repo
      ? await repo.listRecentlyAdded(showAll, 3)
      : learner.listRecentlyAdded(user ?? null, 3);
    return c.json({ items: [], recent });
  }
  const items = repo
    ? await repo.listContinueLearning(user.id, showAll, 3)
    : learner.listContinueLearning(user, 3);
  const recent = items.length === 0
    ? (repo ? await repo.listRecentlyAdded(showAll, 3) : learner.listRecentlyAdded(user, 3))
    : [];
  return c.json({ items, recent });
});

// Per-resource state (completion, bookmark, resume position/page)
learnerRoutes.get("/learner/resources/:code/state", async (c) => {
  const user = assertApproved(c.get("user"));
  const code = resourceCode.parse(c.req.param("code"));
  const repo = getRepo(c);
  const state = repo
    ? await repo.getResourceState(user.id, code, includeUnpublished(c))
    : learner.getResourceState(user, code);
  return c.json({ state });
});

learnerRoutes.put("/learner/resources/:code/state", async (c) => {
  const user = assertApproved(c.get("user"));
  const code = resourceCode.parse(c.req.param("code"));
  const patch = statePatchSchema.parse(await c.req.json());
  const repo = getRepo(c);
  const state = repo
    ? await repo.upsertResourceState(user.id, code, includeUnpublished(c), patch)
    : learner.upsertResourceState(user, code, patch);
  return c.json({ state });
});

learnerRoutes.get("/learner/history", async (c) => {
  const user = assertApproved(c.get("user"));
  const q = paginationSchema.parse({ page: c.req.query("page"), pageSize: c.req.query("pageSize") });
  const repo = getRepo(c);
  return c.json(
    repo
      ? await repo.listHistory(user.id, includeUnpublished(c), q.page, q.pageSize)
      : learner.listHistory(user, q.page, q.pageSize),
  );
});

learnerRoutes.get("/learner/bookmarks", async (c) => {
  const user = assertApproved(c.get("user"));
  const q = paginationSchema.extend({
    type: z.enum(["video", "pdf"]).optional(),
  }).parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    type: c.req.query("type") || undefined,
  });
  const repo = getRepo(c);
  return c.json(
    repo
      ? await repo.listBookmarks(user.id, includeUnpublished(c), q.type, q.page, q.pageSize)
      : learner.listBookmarks(user, q.type, q.page, q.pageSize),
  );
});

learnerRoutes.get("/learner/progress", async (c) => {
  const user = assertApproved(c.get("user"));
  const repo = getRepo(c);
  return c.json(
    repo
      ? await repo.getLearningProgress(user.id, includeUnpublished(c))
      : learner.getLearningProgress(user),
  );
});

learnerRoutes.get("/learner/comments", async (c) => {
  const user = assertApproved(c.get("user"));
  const q = paginationSchema.parse({ page: c.req.query("page"), pageSize: c.req.query("pageSize") });
  const repo = getRepo(c);
  return c.json(
    repo
      ? await repo.listMyComments(user.id, includeUnpublished(c), q.page, q.pageSize)
      : learner.listMyComments(user, q.page, q.pageSize),
  );
});

// Resource comments & replies
learnerRoutes.get("/resources/:code/comments", async (c) => {
  const user = assertApproved(c.get("user"));
  const code = resourceCode.parse(c.req.param("code"));
  const q = paginationSchema.parse({ page: c.req.query("page"), pageSize: c.req.query("pageSize") });
  const repo = getRepo(c);
  return c.json(
    repo
      ? await repo.listResourceComments(code, includeUnpublished(c), q.page, q.pageSize)
      : learner.listResourceComments(user, code, q.page, q.pageSize),
  );
});

learnerRoutes.post("/resources/:code/comments", async (c) => {
  const user = assertApproved(c.get("user"));
  const code = resourceCode.parse(c.req.param("code"));
  const body = commentBodySchema.parse(await c.req.json());
  const repo = getRepo(c);
  const comment = repo
    ? await repo.createResourceComment(user.id, code, includeUnpublished(c), body.body, body.parentId)
    : learner.createResourceComment(user, code, body.body, body.parentId);
  return c.json({ comment }, 201);
});

learnerRoutes.patch("/comments/:id", async (c) => {
  const user = assertApproved(c.get("user"));
  const id = z.string().uuid().parse(c.req.param("id"));
  const body = z.object({ body: z.string().min(1).max(2000) }).parse(await c.req.json());
  const repo = getRepo(c);
  const comment = repo
    ? await repo.updateResourceComment(user.id, id, body.body)
    : learner.updateResourceComment(user, id, body.body);
  return c.json({ comment });
});

learnerRoutes.delete("/comments/:id", async (c) => {
  const user = assertApproved(c.get("user"));
  const id = z.string().uuid().parse(c.req.param("id"));
  const repo = getRepo(c);
  const isAdmin = user.role === "admin" && user.status === "administrator";
  const result = repo
    ? await repo.deleteResourceComment(user.id, id, isAdmin)
    : learner.deleteResourceComment(user, id);
  return c.json(result);
});

// Private technical bug reports
learnerRoutes.post("/resources/:code/bug-reports", async (c) => {
  const user = assertApproved(c.get("user"));
  const code = resourceCode.parse(c.req.param("code"));
  const body = bugReportSchema.parse(await c.req.json());
  const repo = getRepo(c);
  const report = repo
    ? await repo.createBugReport(user.id, code, includeUnpublished(c), body)
    : learner.createBugReport(user, code, body);
  return c.json({ report }, 201);
});

learnerRoutes.get("/admin/bug-reports", async (c) => {
  assertAdmin(c.get("user"));
  const q = paginationSchema.extend({
    status: z.enum(["all", "open", "in_progress", "resolved"]).optional(),
    issueType: z.enum([
      "all", "video_wont_play", "pdf_wont_open", "audio_missing",
      "buffering", "wrong_or_missing_file", "unreadable_page", "other",
    ]).optional(),
  }).parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    status: c.req.query("status") || undefined,
    issueType: c.req.query("issueType") || undefined,
  });
  const repo = getRepo(c);
  return c.json(
    repo
      ? await repo.listAdminBugReports(q.status, q.issueType, q.page, q.pageSize)
      : learner.listAdminBugReports(q.status, q.page, q.pageSize, q.issueType),
  );
});

learnerRoutes.patch("/admin/bug-reports/:id", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const id = z.string().uuid().parse(c.req.param("id"));
  const body = z.object({
    status: z.enum(["open", "in_progress", "resolved"]),
    adminNote: z.string().max(1000).nullable().optional(),
  }).parse(await c.req.json());
  const repo = getRepo(c);
  const report = repo
    ? await repo.updateAdminBugReport(admin.id, id, body.status, body.adminNote)
    : learner.updateAdminBugReport(admin, id, body.status, body.adminNote);
  return c.json({ report });
});

// Learner resource submissions & admin review queue
learnerRoutes.get("/submissions/capabilities", (c) => {
  assertApproved(c.get("user"));
  const storage = getUploadStorage(c.get("env"));
  return c.json({
    available: storage.isAvailable(),
    provider: storage.providerName,
    maxVideoBytes: 500 * 1024 * 1024,
    maxPdfBytes: 50 * 1024 * 1024,
  });
});

learnerRoutes.post("/submissions", async (c) => {
  const user = assertApproved(c.get("user"));
  const storage = getUploadStorage(c.get("env"));
  if (!storage.isAvailable()) {
    throw new AppError("UPLOAD_UNAVAILABLE", "File upload storage is not configured in this environment", 503);
  }
  const body = submissionSchema.parse(await c.req.json());
  const repo = getRepo(c);
  const submission = repo
    ? await repo.createSubmission(user.id, body)
    : learner.createSubmission(user, body);
  return c.json({ submission }, 201);
});

learnerRoutes.post("/submissions/:id/upload-init", async (c) => {
  const user = assertApproved(c.get("user"));
  const id = z.string().uuid().parse(c.req.param("id"));
  const storage = getUploadStorage(c.get("env"));
  if (!storage.isAvailable()) {
    throw new AppError("UPLOAD_UNAVAILABLE", "File upload storage is not configured in this environment", 503);
  }
  const repo = getRepo(c);
  const sub = repo ? await repo.getSubmissionStorageInfo(id) : learner.getSubmissionById(id);
  if (!sub) throw new AppError("NOT_FOUND", "Submission not found", 404);
  if (sub.userId !== user.id) throw new AppError("FORBIDDEN", "You can only upload to your own submission", 403);

  const init = await storage.initUpload({
    submissionId: sub.id,
    userId: user.id,
    filename: sub.filename,
    mimeType: sub.mimeType,
    sizeBytes: sub.sizeBytes,
  });

  if (repo) {
    await repo.completeSubmissionUpload(user.id, id, "pending_upload", init.storageProvider, init.storageKey);
  } else {
    learner.completeSubmissionUpload(user, id, "pending_upload", init.storageProvider, init.storageKey);
  }

  return c.json({
    uploadUrl: init.uploadUrl,
    method: init.method,
    storageProvider: init.storageProvider,
    expiresInSeconds: init.expiresInSeconds,
  });
});

learnerRoutes.put("/submissions/:id/upload", async (c) => {
  const user = assertApproved(c.get("user"));
  const id = z.string().uuid().parse(c.req.param("id"));
  const storage = getUploadStorage(c.get("env"));
  if (!storage.isAvailable() || !storage.putObject) {
    throw new AppError("UPLOAD_UNAVAILABLE", "Direct upload endpoint is unavailable in this environment", 503);
  }
  const repo = getRepo(c);
  const sub = repo ? await repo.getSubmissionStorageInfo(id) : learner.getSubmissionById(id);
  if (!sub) throw new AppError("NOT_FOUND", "Submission not found", 404);
  if (sub.userId !== user.id) throw new AppError("FORBIDDEN", "You can only upload to your own submission", 403);

  const buf = new Uint8Array(await c.req.arrayBuffer());
  const maxBytes = sub.mimeType === "application/pdf" ? 50 * 1024 * 1024 : 500 * 1024 * 1024;
  if (buf.byteLength <= 0 || buf.byteLength > maxBytes) {
    throw new AppError("VALIDATION", "Uploaded file size is invalid or exceeds limit", 400);
  }

  const key = sub.storageKey || buildSubmissionStorageKey(user.id, sub.id, sub.filename);
  const stored = await storage.putObject(key, buf, sub.mimeType);
  if (repo) {
    await repo.completeSubmissionUpload(user.id, id, "pending_upload", storage.providerName, key, stored.sizeBytes);
  } else {
    learner.completeSubmissionUpload(user, id, "pending_upload", storage.providerName, key, stored.sizeBytes);
  }
  return c.json({ ok: true, sizeBytes: stored.sizeBytes });
});

learnerRoutes.post("/submissions/:id/upload-complete", async (c) => {
  const user = assertApproved(c.get("user"));
  const id = z.string().uuid().parse(c.req.param("id"));
  const storage = getUploadStorage(c.get("env"));
  const repo = getRepo(c);
  const sub = repo ? await repo.getSubmissionStorageInfo(id) : learner.getSubmissionById(id);
  if (!sub) throw new AppError("NOT_FOUND", "Submission not found", 404);
  if (sub.userId !== user.id) throw new AppError("FORBIDDEN", "You can only complete your own submission", 403);

  const key = sub.storageKey || buildSubmissionStorageKey(user.id, sub.id, sub.filename);
  const verified = await storage.verifyObject(key);
  if (!verified.exists) {
    if (repo) {
      await repo.completeSubmissionUpload(user.id, id, "upload_failed", storage.providerName, key);
    } else {
      learner.completeSubmissionUpload(user, id, "upload_failed", storage.providerName, key);
    }
    throw new AppError("VALIDATION", "Uploaded file could not be verified in storage", 400);
  }

  const submission = repo
    ? await repo.completeSubmissionUpload(user.id, id, "uploaded", storage.providerName, key, verified.sizeBytes)
    : learner.completeSubmissionUpload(user, id, "uploaded", storage.providerName, key, verified.sizeBytes);
  return c.json({ submission });
});

learnerRoutes.delete("/submissions/:id", async (c) => {
  const user = assertApproved(c.get("user"));
  const id = z.string().uuid().parse(c.req.param("id"));
  const repo = getRepo(c);
  const sub = repo ? await repo.getSubmissionStorageInfo(id) : learner.getSubmissionById(id);
  if (!sub) throw new AppError("NOT_FOUND", "Submission not found", 404);
  if (sub.userId !== user.id) throw new AppError("FORBIDDEN", "You can only cancel your own submission", 403);

  const deleted = repo ? await repo.deleteSubmission(user.id, id) : learner.deleteSubmission(user, id);
  if (!deleted) {
    throw new AppError("VALIDATION", "Only pending or failed uploads can be cancelled", 400);
  }
  const storage = getUploadStorage(c.get("env"));
  if (sub.storageKey && storage.deleteObject) {
    await storage.deleteObject(sub.storageKey);
  }
  return c.json({ ok: true });
});

learnerRoutes.get("/admin/submissions/:id/preview", async (c) => {
  assertAdmin(c.get("user"));
  const id = z.string().uuid().parse(c.req.param("id"));
  const repo = getRepo(c);
  const sub = repo ? await repo.getSubmissionStorageInfo(id) : learner.getSubmissionById(id);
  if (!sub || sub.uploadStatus !== "uploaded" || !sub.storageKey) {
    throw new AppError("NOT_FOUND", "Uploaded submission file not found", 404);
  }
  const storage = getUploadStorage(c.get("env"));
  if (!storage.readObject) {
    throw new AppError("UPLOAD_UNAVAILABLE", "Submission preview is unavailable for this storage provider", 503);
  }
  const obj = await storage.readObject(sub.storageKey);
  if (!obj) throw new AppError("NOT_FOUND", "Submission file missing from storage", 404);

  return new Response(obj.bytes.buffer as ArrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": obj.mimeType,
      "Content-Length": String(obj.sizeBytes),
      "Content-Disposition": "inline",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

learnerRoutes.get("/learner/submissions", async (c) => {
  const user = assertApproved(c.get("user"));
  const q = paginationSchema.parse({ page: c.req.query("page"), pageSize: c.req.query("pageSize") });
  const repo = getRepo(c);
  return c.json(
    repo
      ? await repo.listMySubmissions(user.id, q.page, q.pageSize)
      : learner.listMySubmissions(user, q.page, q.pageSize),
  );
});

learnerRoutes.get("/admin/submissions", async (c) => {
  assertAdmin(c.get("user"));
  const q = paginationSchema.extend({
    status: z.enum(["all", "pending_review", "approved", "rejected", "published"]).optional(),
  }).parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    status: c.req.query("status") || undefined,
  });
  const repo = getRepo(c);
  return c.json(
    repo
      ? await repo.listAdminSubmissions(q.status, q.page, q.pageSize)
      : learner.listAdminSubmissions(q.status, q.page, q.pageSize),
  );
});

learnerRoutes.post("/admin/submissions/:id/review", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const id = z.string().uuid().parse(c.req.param("id"));
  const body = z.object({
    decision: z.enum(["approve", "reject"]),
    reviewNote: z.string().max(1000).nullable().optional(),
  }).parse(await c.req.json());
  const repo = getRepo(c);
  const submission = repo
    ? await repo.reviewAdminSubmission(admin.id, id, body.decision, body.reviewNote)
    : learner.reviewAdminSubmission(admin, id, body.decision, body.reviewNote);
  return c.json({ submission });
});
