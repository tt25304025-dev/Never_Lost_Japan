import { Hono } from "hono";
import type { WorkerBindings } from "../lib/env";
import type { AppVariables } from "../middleware/security";
import * as catalogue from "../services/catalogue";

/** Express-compatible routes used by the existing UI. */
export const legacy = new Hono<{
  Bindings: WorkerBindings;
  Variables: AppVariables;
}>();

legacy.get("/api/health", (c) => {
  return c.json({
    ok: true,
    lessons: catalogue.listResources({
      page: 1,
      pageSize: 1,
      publishedOnly: false,
    }).total,
  });
});

legacy.get("/api/jlpt/:level", (c) => {
  const env = c.get("env");
  return c.json(
    catalogue.listJlptLevel(c.req.param("level"), env.DEV_EXPOSE_CATALOGUE_METADATA),
  );
});

legacy.get("/api/course/:level/:courseSlug", (c) => {
  const env = c.get("env");
  return c.json(
    catalogue.getCourse(
      c.req.param("level"),
      c.req.param("courseSlug"),
      env.DEV_EXPOSE_CATALOGUE_METADATA,
    ),
  );
});

legacy.get("/api/lesson/:level/:courseSlug/:lessonId", (c) => {
  const env = c.get("env");
  const lessonId = Number(c.req.param("lessonId"));
  return c.json(
    catalogue.getLesson(
      c.req.param("level"),
      c.req.param("courseSlug"),
      lessonId,
      env.DEV_EXPOSE_CATALOGUE_METADATA,
    ),
  );
});
