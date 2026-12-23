import type { Context } from "hono";
import type { WorkerBindings } from "../lib/env";
import type { AppVariables } from "../middleware/security";
import type { ResourceRecord } from "../types";

export async function courseRows(
  c: Context<{ Bindings: WorkerBindings; Variables: AppVariables }>,
  level?: string,
  courseSlug?: string,
) {
  const repo = c.get("repository");
  if (!repo) return undefined;
  const rows: ResourceRecord[] = [];
  const pageSize = 500;
  for (let page = 1; ; page++) {
    const result = await repo.resources({
      page, pageSize, type: "video", level: level?.toUpperCase(), courseSlug,
      publishedOnly: !c.get("env").DEV_EXPOSE_CATALOGUE_METADATA,
    });
    rows.push(...result.items);
    if (page >= result.totalPages) return rows;
  }
}
