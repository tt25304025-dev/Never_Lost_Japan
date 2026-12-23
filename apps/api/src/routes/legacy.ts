import { Hono } from "hono";
import type { WorkerBindings } from "../lib/env";
import type { AppVariables } from "../middleware/security";
import { courseRows } from "./catalogue-context";
import { z } from "zod";
import * as catalogue from "../services/catalogue";
import { isAdminPreviewUser } from "../media/pilot-access";

/** Express-compatible routes used by the existing UI. */
export const legacy = new Hono<{
  Bindings: WorkerBindings;
  Variables: AppVariables;
}>();

legacy.get("/api/health", async (c) => {
  const repository = c.get("repository");
  return c.json({
    ok: true,
    lessons: repository ? (await repository.resources({ page: 1, pageSize: 0, publishedOnly: false })).total : catalogue.listResources({
      page: 1,
      pageSize: 1,
      publishedOnly: false,
    }).total,
  });
});

legacy.get("/api/jlpt/:level", async (c) => {
  const expose = c.get("env").DEV_EXPOSE_CATALOGUE_METADATA || isAdminPreviewUser(c.get("user"));
  return c.json(
    catalogue.listJlptLevel(c.req.param("level"), expose,
      await courseRows(c, c.req.param("level"))),
  );
});

legacy.get("/api/course/:level/:courseSlug", async (c) => {
  const expose = c.get("env").DEV_EXPOSE_CATALOGUE_METADATA || isAdminPreviewUser(c.get("user"));
  return c.json(
    catalogue.getCourse(
      c.req.param("level"),
      c.req.param("courseSlug"),
      expose,
      await courseRows(c, c.req.param("level"), c.req.param("courseSlug")),
    ),
  );
});

legacy.get("/api/lesson/:level/:courseSlug/:lessonId", async (c) => {
  const expose = c.get("env").DEV_EXPOSE_CATALOGUE_METADATA || isAdminPreviewUser(c.get("user"));
  const lessonId = z.coerce.number().int().min(0).max(2147483647).parse(c.req.param("lessonId"));
  return c.json(
    catalogue.getLesson(
      c.req.param("level"),
      c.req.param("courseSlug"),
      lessonId,
      expose,
      await courseRows(c, c.req.param("level"), c.req.param("courseSlug")),
    ),
  );
});
