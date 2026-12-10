import { Hono } from "hono";
import type { WorkerBindings } from "../lib/env";
import type { AppVariables } from "../middleware/security";
import {
  paginationSchema,
  searchQuerySchema,
  userStatusSchema,
  eligibleAccountSchema,
  publicationSchema,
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
  getStatistics,
  listAdminResources,
  listAudit,
  listEligibleAccounts,
} from "../services/admin";
import { authorizeMediaAccess } from "../media/providers";
import { getStore } from "../repositories/memory-store";
import { AppError } from "../lib/errors";

export const v1 = new Hono<{ Bindings: WorkerBindings; Variables: AppVariables }>();

v1.get("/health", (c) => {
  const store = getStore();
  return c.json({
    ok: true,
    service: "neverlost-api",
    environment: c.get("env").ENVIRONMENT,
    authMode: c.get("env").AUTH_MODE,
    resources: store.resources.length,
    published: store.resources.filter((r) => r.is_published).length,
    requestId: c.get("requestId"),
  });
});

v1.get("/levels", (c) => {
  const env = c.get("env");
  return c.json({
    levels: catalogue.listLevels(env.DEV_EXPOSE_CATALOGUE_METADATA),
  });
});

v1.get("/courses", (c) => {
  const env = c.get("env");
  const level = c.req.query("level");
  if (!level) throw new AppError("VALIDATION", "level query required", 400);
  return c.json(catalogue.listJlptLevel(level, env.DEV_EXPOSE_CATALOGUE_METADATA));
});

v1.get("/courses/:id/lessons", (c) => {
  const env = c.get("env");
  const level = c.req.query("level");
  if (!level) throw new AppError("VALIDATION", "level query required", 400);
  return c.json(
    catalogue.getCourse(level, c.req.param("id"), env.DEV_EXPOSE_CATALOGUE_METADATA),
  );
});

v1.get("/resources", (c) => {
  const env = c.get("env");
  const q = paginationSchema.extend({
    type: searchQuerySchema.shape.type,
    level: searchQuerySchema.shape.level,
  }).parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    type: c.req.query("type") || undefined,
    level: c.req.query("level") || undefined,
  });
  return c.json(
    catalogue.listResources({
      ...q,
      publishedOnly: !env.DEV_EXPOSE_CATALOGUE_METADATA,
    }),
  );
});

v1.get("/resources/:code", (c) => {
  const env = c.get("env");
  return c.json(
    catalogue.getResourceByCode(
      c.req.param("code"),
      !env.DEV_EXPOSE_CATALOGUE_METADATA,
    ),
  );
});

v1.get("/search", (c) => {
  const q = searchQuerySchema.parse({
    q: c.req.query("q") ?? "",
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    type: c.req.query("type") || undefined,
    level: c.req.query("level") || undefined,
    category: c.req.query("category") || undefined,
  });
  return c.json(
    catalogue.searchResources(q.q, {
      page: q.page,
      pageSize: q.pageSize,
      type: q.type,
      level: q.level,
      category: q.category,
      publishedOnly: true, // search always published-only
    }),
  );
});

v1.get("/pdfs", (c) => {
  const env = c.get("env");
  const q = paginationSchema.parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
  });
  return c.json(
    catalogue.listPdfs({
      ...q,
      publishedOnly: !env.DEV_EXPOSE_CATALOGUE_METADATA,
    }),
  );
});

v1.get("/me", (c) => {
  const user = c.get("user");
  if (!user) throw new AppError("UNAUTHORIZED", "Authentication required", 401);
  return c.json({ user });
});

v1.get("/resources/:code/access", async (c) => {
  const user = assertApproved(c.get("user"));
  const resource = catalogue.findResourceEntity(c.req.param("code"));
  if (!resource) throw new AppError("NOT_FOUND", "Resource not found", 404);
  const op = (c.req.query("op") ||
    (resource.resource_type === "video" ? "watch" : "read")) as
    | "watch"
    | "read"
    | "download";
  const result = await authorizeMediaAccess(user, resource, op, c.get("env"));
  if (!result.allowed) {
    throw new AppError("ACCESS_DENIED", result.reason || "Access denied", 403);
  }
  return c.json(result);
});

v1.get("/resources/:code/download", async (c) => {
  const user = assertApproved(c.get("user"));
  const resource = catalogue.findResourceEntity(c.req.param("code"));
  if (!resource) throw new AppError("NOT_FOUND", "Resource not found", 404);
  const result = await authorizeMediaAccess(user, resource, "download", c.get("env"));
  if (!result.allowed) {
    throw new AppError("ACCESS_DENIED", result.reason || "Access denied", 403);
  }
  return c.json(result);
});

v1.get("/media/synthetic/:code", (c) => {
  // Tiny placeholder payload for synthetic media tests (not a real video/pdf)
  const code = c.req.param("code");
  const resource = catalogue.findResourceEntity(code);
  if (!resource || resource.storage_provider !== "synthetic" || !resource.is_published) {
    throw new AppError("NOT_FOUND", "Synthetic media not found", 404);
  }
  const body = `Never Lost Japan synthetic media placeholder for ${code}\n`;
  return c.text(body, 200, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
  });
});

// Admin
v1.get("/admin/users", (c) => {
  assertAdmin(c.get("user"));
  const q = paginationSchema.extend({ q: searchQuerySchema.shape.q }).parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q") ?? "",
  });
  return c.json(listUsers(q.q, q.page, q.pageSize));
});

v1.patch("/admin/users/:id/status", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const body = userStatusSchema.parse(await c.req.json());
  const user = patchUserStatus(c.req.param("id"), body.status, admin, body.reason);
  return c.json({ user });
});

v1.get("/admin/statistics", (c) => {
  assertAdmin(c.get("user"));
  return c.json(getStatistics(c.get("env")));
});

v1.get("/admin/resources", (c) => {
  assertAdmin(c.get("user"));
  const q = paginationSchema.extend({ q: searchQuerySchema.shape.q }).parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    q: c.req.query("q") ?? "",
  });
  return c.json(listAdminResources(q.page, q.pageSize, q.q));
});

v1.patch("/admin/resources/:code/publication", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const body = publicationSchema.parse(await c.req.json());
  const resource = catalogue.setPublication(
    c.req.param("code"),
    body.is_published,
    admin.id,
  );
  return c.json({ resource });
});

v1.get("/admin/audit", (c) => {
  assertAdmin(c.get("user"));
  const q = paginationSchema.parse({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
  });
  return c.json(listAudit(q.page, q.pageSize));
});

v1.get("/admin/eligible-accounts", (c) => {
  assertAdmin(c.get("user"));
  return c.json({ items: listEligibleAccounts() });
});

v1.post("/admin/eligible-accounts", async (c) => {
  const admin = assertAdmin(c.get("user"));
  const body = eligibleAccountSchema.parse(await c.req.json());
  const row = upsertEligibleEmail(body.email, body.note ?? null, admin);
  return c.json({ item: row }, 201);
});

v1.delete("/admin/eligible-accounts/:email", (c) => {
  const admin = assertAdmin(c.get("user"));
  removeEligibleEmail(decodeURIComponent(c.req.param("email")), admin);
  return c.json({ ok: true });
});
