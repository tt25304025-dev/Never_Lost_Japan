import type { Context } from "hono";
import type { SupabaseRepository } from "../repositories/supabase";
import { Hono } from "hono";
import { z } from "zod";
import { getStore, publicResourceView, syntheticDownloadAvailable } from "../repositories/memory-store";
import { courseRows } from "./catalogue-context";
import type { WorkerBindings } from "../lib/env";
import type { AppVariables } from "../middleware/security";
import {
  paginationSchema,
  searchQuerySchema,
  userStatusSchema,
  eligibleAccountSchema,
  publicationSchema,
  nicRegistrationSchema,
  registrationReviewSchema,
} from "../schemas/common";
import * as catalogue from "../services/catalogue";
import {
  assertAdmin,
  assertApproved,
  listUsers,
  patchUserStatus,
  upsertEligibleEmail,
  removeEligibleEmail,
} from "../services/auth";
import {
  getMyRegistration,
  listMemoryRegistrations,
  reviewMemoryRegistration,
  submitNicRegistration,
} from "../services/registration";
import {
  getStatistics,
  listAdminResources,
  listAudit,
  listEligibleAccounts,
  adminResourceView,
} from "../services/admin";
import { syntheticContent } from "../media/synthetic-content";
import { syntheticWatchUser } from "../media/synthetic-watch";
import { authorizeMediaAccess, resolveDriveFileId, resolvePrivateReference } from "../media/providers";
import { assertPilotAccess, isAdminPreviewUser } from "../media/pilot-access";
import { readDriveCapability } from "../media/drive-capability";
import { proxyDriveMedia } from "../media/drive-delivery";
import { requirePdfBytes, servePdfBytes } from "../media/pdf-delivery";
import { assertDriveFileId } from "../media/drive-delivery";
import { AppError } from "../lib/errors";
import { learnerRoutes } from "./learner";

const resourceCode = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const mediaOperation = z.enum(["watch", "read", "download"]);

function canExposeUnpublished(c: Context<{ Bindings: WorkerBindings; Variables: AppVariables }>) {
  return c.get("env").DEV_EXPOSE_CATALOGUE_METADATA || isAdminPreviewUser(c.get("user"));
}

async function findResource(c: Context<{ Bindings: WorkerBindings; Variables: AppVariables }>, publishedOnly: boolean) {
  const code = resourceCode.parse(c.req.param("code"));
  const repo = c.get("repository");
  const row = repo
    ? (await repo.resources({ code, page: 1, pageSize: 1, publishedOnly })).items[0]
    : catalogue.findResourceEntity(code);
  if (!row || (publishedOnly && !row.is_published)) throw new AppError("NOT_FOUND", "Resource not found", 404);
  return row;
}

async function resourcePage(repo: SupabaseRepository | undefined, options: Parameters<SupabaseRepository["resources"]>[0]) {
  if (!repo) return catalogue.listResources(options);
  const result = await repo.resources(options);
  return { ...result, items: result.items.map(publicResourceView) };
}

export const v1 = new Hono<{ Bindings: WorkerBindings; Variables: AppVariables }>();

v1.get("/health", async (c) => {
  const repository = c.get("repository");
  const store = repository ? undefined : getStore();
  const summary = repository ? await repository.catalogueCounts() : undefined;
  return c.json({
    ok: true,
    service: "neverlost-api",
    environment: c.get("env").ENVIRONMENT,
    authMode: c.get("env").AUTH_MODE,
    resources: summary?.total ?? store?.resources.length,
    published: summary?.published ?? store?.resources.filter((r) => r.is_published).length,
    requestId: c.get("requestId"),
  });
});

v1.get("/levels", async (c) => {
  return c.json({
    levels: catalogue.listLevels(canExposeUnpublished(c), await courseRows(c)),
  });
});

v1.get("/courses", async (c) => {
  const level = c.req.query("level");
  if (!level) throw new AppError("VALIDATION", "level query required", 400);
  return c.json(catalogue.listJlptLevel(level, canExposeUnpublished(c), await courseRows(c, level)));
});

v1.get("/courses/:id/lessons", async (c) => {
  const level = c.req.query("level");
  if (!level) throw new AppError("VALIDATION", "level query required", 400);
  return c.json(
    catalogue.getCourse(level, c.req.param("id"), canExposeUnpublished(c),
      await courseRows(c, level, c.req.param("id"))),
  );
});

v1.get("/resources", async (c) => {
  const q = paginationSchema.extend({
    type: searchQuerySchema.shape.type,
    level: searchQuerySchema.shape.level,
    category: searchQuerySchema.shape.category,
  }).parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    type: c.req.query("type") || undefined,
    level: c.req.query("level") || undefined,
    category: c.req.query("category") || undefined,
  });
  return c.json(await resourcePage(c.get("repository"), { ...q, publishedOnly: !canExposeUnpublished(c) }));
});

v1.get("/resources/:code", async (c) => {
  const repository = c.get("repository");
  const publishedOnly = !canExposeUnpublished(c);
  if (repository) {
    const row = await findResource(c, publishedOnly);
    return c.json(publicResourceView(row));
  }
  return c.json(
    catalogue.getResourceByCode(
      c.req.param("code"),
      publishedOnly,
    ),
  );
});

v1.get("/resource-filters", async (c) => {
  const type = searchQuerySchema.shape.type.parse(c.req.query("type"));
  const repo = c.get("repository");
  const publishedOnly = !canExposeUnpublished(c);
  return c.json(repo ? await repo.resourceFilters(type, publishedOnly) : catalogue.resourceFilters(type, publishedOnly));
});

v1.get("/search", async (c) => {
  const q = searchQuerySchema.parse({
    q: c.req.query("q") ?? "",
    subcategory: c.req.query("subcategory") || undefined,
    course: c.req.query("course") || undefined,
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    type: c.req.query("type") || undefined,
    level: c.req.query("level") || undefined,
    category: c.req.query("category") || undefined,
  });
  const repository = c.get("repository");
  const publishedOnly = !isAdminPreviewUser(c.get("user"));
  if (repository) return c.json(await resourcePage(repository, { ...q, courseSlug: q.course, publishedOnly }));
  return c.json(
    catalogue.searchResources(q.q, {
      page: q.page,
      pageSize: q.pageSize,
      type: q.type,
      level: q.level,
      category: q.category,
      subcategory: q.subcategory,
      course: q.course,
      publishedOnly,
    }),
  );
});

v1.get("/pdfs", async (c) => {
  const q = paginationSchema.parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
  });
  return c.json(await resourcePage(c.get("repository"), {
    ...q, type: "pdf", publishedOnly: !canExposeUnpublished(c),
  }));
});

v1.get("/me", (c) => {
  const user = c.get("user");
  if (!user) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  return c.json({ user });
});

v1.get("/registration", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  return c.json(await getMyRegistration(user, c.get("repository")));
});

v1.post("/registration", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  const body = nicRegistrationSchema.parse(await c.req.json());
  const result = await submitNicRegistration(user, body, c.get("env"), c.get("repository"));
  return c.json(result);
});

v1.route("/", learnerRoutes);

v1.get("/resources/:code/access", async (c) => {
  const user = assertApproved(c.get("user"));
  const resource = await findResource(c, Boolean(c.get("repository")) && !isAdminPreviewUser(user));
  const op = mediaOperation.parse(c.req.query("op") ?? (resource.resource_type === "video" ? "watch" : "read"));
  const result = await authorizeMediaAccess(user, resource, op, c.get("env"), c.get("repository"));
  if (!result.allowed) {
    throw new AppError("ACCESS_DENIED", result.reason || "Access denied", 403);
  }
  return c.json(result);
});

v1.route("/", learnerRoutes);

v1.get("/resources/:code/download", async (c) => {
  const user = assertApproved(c.get("user"));
  const resource = await findResource(c, Boolean(c.get("repository")) && !isAdminPreviewUser(user));
  const result = await authorizeMediaAccess(user, resource, "download", c.get("env"), c.get("repository"));
  if (!result.allowed) {
    throw new AppError("ACCESS_DENIED", result.reason || "Access denied", 403);
  }
  return c.json(result);
});

v1.route("/", learnerRoutes);

v1.get("/resources/:code/capability/renew", async (c) => {
  const user = assertApproved(c.get("user"));
  const env = c.get("env");
  if (!env.MEDIA_CAPABILITY_SECRET) throw new AppError("MEDIA_UNAVAILABLE", "Media capability signing is not configured", 503);
  const code = resourceCode.parse(c.req.param("code"));
  const capability = await readDriveCapability(env.MEDIA_CAPABILITY_SECRET, c.req.query("grant") ?? "");
  if (capability.code !== code || capability.userId !== user.id) {
    throw new AppError("FORBIDDEN", "Media capability does not belong to this account", 403);
  }
  const resource = await findResource(c, Boolean(c.get("repository")) && !isAdminPreviewUser(user));
  if (resource.resource_id !== capability.resourceId) throw new AppError("NOT_FOUND", "Resource not found", 404);
  const result = await authorizeMediaAccess(user, resource, capability.operation, env, c.get("repository"));
  if (!result.allowed) throw new AppError("ACCESS_DENIED", result.reason || "Access denied", 403);
  return c.json(result);
});

v1.route("/", learnerRoutes);

v1.get("/media/pdf/:code", async (c) => {
  const env = c.get("env");
  if (!env.MEDIA_DELIVERY_ENABLED) throw new AppError("NOT_FOUND", "Resource not found", 404);
  const code = resourceCode.parse(c.req.param("code"));
  if (!env.MEDIA_CAPABILITY_SECRET) throw new AppError("MEDIA_UNAVAILABLE", "Media capability signing is not configured", 503);
  const capability = await readDriveCapability(env.MEDIA_CAPABILITY_SECRET, c.req.query("grant") ?? "");
  if (capability.code !== code) throw new AppError("UNAUTHORIZED", "Invalid media capability", 401);
  const operation = mediaOperation.parse(c.req.query("op") ?? capability.operation);
  if (operation !== capability.operation) throw new AppError("UNAUTHORIZED", "Invalid media capability", 401);

  const current = c.get("user");
  if (current && current.id !== capability.userId) {
    throw new AppError("FORBIDDEN", "Media capability does not belong to this account", 403);
  }
  const repository = c.get("repository");
  const account = current ?? (repository
    ? await repository.accountById(capability.userId)
    : getStore().users.get(capability.userId) ?? null);
  assertApproved(account);

  const resource = repository
    ? (await repository.resources({ code, page: 1, pageSize: 1, publishedOnly: false })).items[0]
    : catalogue.findResourceEntity(code);
  if (!resource || resource.resource_id !== capability.resourceId || resource.resource_type !== "pdf") {
    throw new AppError("NOT_FOUND", "Resource not found", 404);
  }
  if (!isAdminPreviewUser(account) && (
    !resource.is_published || !resource.publication_eligible ||
    resource.distribution_rights_status !== "verified_approved" ||
    resource.review_status === "pending_review"
  )) {
    throw new AppError("ACCESS_DENIED", "Resource access denied", 403);
  }
  if (operation === "download" && resource.download_allowed !== true) {
    throw new AppError("DOWNLOAD_NOT_ALLOWED", "Download is not permitted for this resource", 403);
  }
  if (operation !== "download" && operation !== "read") {
    throw new AppError("INVALID_OPERATION", "Operation does not match this media type", 400);
  }
  if (!account) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  assertPilotAccess(account, resource, env);
  const reference = await resolvePrivateReference(resource, repository);
  const fileId = reference && typeof reference === "object" ? (reference as { file_id?: unknown }).file_id : undefined;
  if (typeof fileId === "string") {
    return proxyDriveMedia({
      fileId: assertDriveFileId(fileId),
      env,
      range: c.req.header("Range"),
      download: operation === "download",
      code,
      filenameExtension: "pdf",
    });
  }
  return servePdfBytes(requirePdfBytes(resource.resource_id), {
    range: c.req.header("Range"),
    download: operation === "download",
    code,
  });
});

v1.get("/media/drive/:code", async (c) => {
  const env = c.get("env");
  if (!env.MEDIA_DELIVERY_ENABLED) throw new AppError("NOT_FOUND", "Resource not found", 404);
  const code = resourceCode.parse(c.req.param("code"));
  const token = c.req.query("grant") ?? "";
  if (!env.MEDIA_CAPABILITY_SECRET) throw new AppError("MEDIA_UNAVAILABLE", "Media capability signing is not configured", 503);
  const capability = await readDriveCapability(env.MEDIA_CAPABILITY_SECRET, token);
  if (capability.code !== code) throw new AppError("UNAUTHORIZED", "Invalid media capability", 401);
  const operation = mediaOperation.parse(c.req.query("op") ?? capability.operation);
  if (operation !== capability.operation) throw new AppError("UNAUTHORIZED", "Invalid media capability", 401);

  const current = c.get("user");
  if (current && current.id !== capability.userId) {
    throw new AppError("FORBIDDEN", "Media capability does not belong to this account", 403);
  }
  const repository = c.get("repository");
  const account = current ?? (repository
    ? await repository.accountById(capability.userId)
    : getStore().users.get(capability.userId) ?? null);
  assertApproved(account);

  const resource = repository
    ? (await repository.resources({ code, page: 1, pageSize: 1, publishedOnly: false })).items[0]
    : catalogue.findResourceEntity(code);
  if (!resource || resource.resource_id !== capability.resourceId || resource.storage_provider !== "google_drive") {
    throw new AppError("NOT_FOUND", "Resource not found", 404);
  }
  if (!isAdminPreviewUser(account) && (
    !resource.is_published || !resource.publication_eligible ||
    resource.distribution_rights_status !== "verified_approved" ||
    resource.review_status === "pending_review"
  )) {
    throw new AppError("ACCESS_DENIED", "Resource access denied", 403);
  }
  if (operation === "download" && resource.download_allowed !== true) {
    throw new AppError("DOWNLOAD_NOT_ALLOWED", "Download is not permitted for this resource", 403);
  }
  if (operation === "watch" && resource.resource_type !== "video") {
    throw new AppError("INVALID_OPERATION", "Watch requires a video resource", 400);
  }
  if (!account) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  assertPilotAccess(account, resource, env);
  const fileId = await resolveDriveFileId(resource, repository);
  return proxyDriveMedia({
    fileId,
    env,
    range: c.req.header("Range"),
    download: operation === "download",
    code,
  });
});

v1.get("/media/synthetic/:code", (c) => {
  if (c.get("repository")) throw new AppError("NOT_FOUND", "Resource not found", 404);
  const code = resourceCode.parse(c.req.param("code"));
  let user = c.get("user");
  const token = c.req.query("grant");
  if (!user && token && c.req.query("op") === "watch") {
    user = syntheticWatchUser(token, code);
  }
  assertApproved(user);
  const resource = catalogue.findResourceEntity(code);
  if (!resource || resource.storage_provider !== "synthetic" || !resource.is_published ||
      !resource.publication_eligible || resource.review_status === "pending_review" ||
      resource.distribution_rights_status !== "verified_approved") {
    throw new AppError("NOT_FOUND", "Synthetic media not found", 404);
  }
  const operation = mediaOperation.parse(c.req.query("op") ?? (resource.resource_type === "video" ? "watch" : "read"));
  if (operation === "download" && !syntheticDownloadAvailable(resource)) {
    throw new AppError("DOWNLOAD_NOT_ALLOWED", "Download is not permitted for this resource", 403);
  }
  if (operation !== "download" && operation !== (resource.resource_type === "video" ? "watch" : "read")) {
    throw new AppError("INVALID_OPERATION", "Operation does not match this media type", 400);
  }
  return syntheticContent(resource.resource_type, operation, code, c.req.header("Range"));
});

// Admin
v1.get("/admin/users", async (c) => {
  assertAdmin(c.get("user"));
  const q = paginationSchema.extend({ q: searchQuerySchema.shape.q }).parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q") ?? "",
  });
  const repo = c.get("repository");
  return c.json(repo ? await repo.users(q.q, q.page, q.pageSize) : listUsers(q.q, q.page, q.pageSize));
});

v1.patch("/admin/users/:id/status", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const body = userStatusSchema.parse(await c.req.json());
  const id = z.uuid().parse(c.req.param("id"));
  const repo = c.get("repository");
  const user = repo ? await repo.patchStatus(admin.id, id, body.status, body.reason)
    : patchUserStatus(id, body.status, admin, body.reason);
  return c.json({ user });
});

v1.get("/admin/statistics", async (c) => {
  assertAdmin(c.get("user"));
  const repo = c.get("repository");
  return c.json(repo ? await repo.statistics() : getStatistics(c.get("env")));
});

v1.get("/admin/resources", async (c) => {
  assertAdmin(c.get("user"));
  const q = searchQuerySchema.parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q") ?? "",
    type: c.req.query("type") || undefined,
    level: c.req.query("level") || undefined,
    category: c.req.query("category") || undefined,
  });
  const repo = c.get("repository");
  if (!repo) return c.json(listAdminResources(q.page, q.pageSize, q.q, q));
  const result = await repo.resources({ ...q, publishedOnly: false });
  return c.json({ ...result, items: result.items.map(adminResourceView) });
});

v1.patch("/admin/resources/:code/publication", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const body = publicationSchema.parse(await c.req.json());
  const repo = c.get("repository");
  const code = resourceCode.parse(c.req.param("code"));
  const resource = repo ? publicResourceView(await repo.setPublication(admin.id, code, body.is_published))
    : catalogue.setPublication(code, body.is_published, admin.id);
  return c.json({ resource });
});

v1.post("/admin/resources/bulk-publish-videos", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const repo = c.get("repository");
  const result = repo
    ? await repo.bulkPublishRightsClearedVideos(admin.id)
    : catalogue.bulkPublishRightsClearedVideos(admin.id);
  return c.json(result);
});

v1.route("/", learnerRoutes);

v1.get("/admin/audit", async (c) => {
  assertAdmin(c.get("user"));
  const q = paginationSchema.parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
  });
  const repo = c.get("repository");
  return c.json(repo ? await repo.audit(q.page, q.pageSize) : listAudit(q.page, q.pageSize));
});

v1.get("/admin/eligible-accounts", async (c) => {
  assertAdmin(c.get("user"));
  const repo = c.get("repository");
  return c.json({ items: repo ? await repo.eligibleAccounts() : listEligibleAccounts() });
});

v1.post("/admin/eligible-accounts", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const body = eligibleAccountSchema.parse(await c.req.json());
  const repo = c.get("repository");
  const row = repo ? await repo.upsertEligible(admin.id, body.email, body.note ?? null)
    : upsertEligibleEmail(body.email, body.note ?? null, admin);
  return c.json({ item: row }, 201);
});

v1.delete("/admin/eligible-accounts/:email", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const email = eligibleAccountSchema.shape.email.parse(c.req.param("email"));
  const repo = c.get("repository");
  if (repo) await repo.removeEligible(admin.id, email);
  else removeEligibleEmail(email, admin);
  return c.json({ ok: true });
});

v1.get("/admin/registrations", async (c) => {
  assertAdmin(c.get("user"));
  const q = paginationSchema.extend({
    q: searchQuerySchema.shape.q,
    status: z.enum(["all", "pending_review", "approved", "rejected", "correction_requested", "valid"]).optional(),
  }).parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q") ?? "",
    status: c.req.query("status") || undefined,
  });
  const repo = c.get("repository");
  return c.json(
    repo
      ? await repo.adminRegistrations(q.status, q.q, q.page, q.pageSize)
      : listMemoryRegistrations(q.status, q.q, q.page, q.pageSize),
  );
});

v1.post("/admin/registrations/:userId/review", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const userId = z.uuid().parse(c.req.param("userId"));
  const body = registrationReviewSchema.parse(await c.req.json());
  const repo = c.get("repository");
  const result = repo
    ? await repo.reviewRegistration(admin.id, userId, body.decision, body.reason)
    : reviewMemoryRegistration(admin, userId, body.decision, body.reason);
  return c.json(result);
});

v1.route("/", learnerRoutes);
