import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { normalizeSearchText, compactNormalized } from "../src/lib/normalize";
import { setupApp, api, testEnv } from "./helpers";
import type { ResourceRecord } from "../src/types";

describe("normalization", () => {
  it("normalizes full-width and case", () => {
    expect(normalizeSearchText("Ｓｈｉｎｋａｎｚｅｎ")).toContain("shinkanzen");
    expect(compactNormalized("Shinkanzen Master")).toBe("shinkanzenmaster");
  });
});

describe("health and public catalogue", () => {
  it("returns health", async () => {
    const app = setupApp();
    const { res, json } = await api(app, "/api/v1/health");
    expect(res.status).toBe(200);
    expect((json as { ok: boolean }).ok).toBe(true);
  });

  it("serves Express-compatible JLPT level", async () => {
    const app = setupApp();
    const { res, json } = await api(app, "/api/jlpt/N1");
    expect(res.status).toBe(200);
    const body = json as { level: string; courses: Array<{ slug: string }> };
    expect(body.level).toBe("N1");
    expect(body.courses.length).toBeGreaterThan(0);
    expect(body.courses.some((c) => c.slug === "kanji")).toBe(true);
  });

  it("preserves teaching order in course lessons", async () => {
    const app = setupApp();
    const { json } = await api(app, "/api/course/N1/kanji");
    const body = json as {
      sections: Array<{ lessons: Array<{ sortOrder: number; lessonId: number }> }>;
    };
    const lessons = body.sections.flatMap((s) => s.lessons);
    const orders = lessons.map((l) => l.sortOrder);
    const sorted = [...orders].sort((a, b) => a - b);
    expect(orders).toEqual(sorted);
  });

  it("does not leak private storage fields", async () => {
    const app = setupApp();
    const { text } = await api(app, "/api/v1/resources?pageSize=5");
    expect(text).not.toMatch(/google_drive_file_id/);
    expect(text).not.toMatch(/"file_id"/);
    expect(text).not.toMatch(/private_storage_reference/);
    expect(text).not.toMatch(/Library\//);
  });
});

describe("search", () => {
  it("matches Shinkanzen Master alias to 新完全マスター", async () => {
    const app = setupApp();
    const { res, json } = await api(app, "/api/v1/search?q=Shinkanzen%20Master");
    expect(res.status).toBe(200);
    const body = json as { items: Array<{ japanese_title: string | null; public_resource_code: string }> };
    expect(body.items.some((i) => i.japanese_title === "新完全マスター")).toBe(true);
  });

  it("returns only published search results", async () => {
    const app = setupApp();
    const { json } = await api(app, "/api/v1/search?q=N1");
    const body = json as { items: Array<{ is_published: boolean }> };
    expect(body.items.every((i) => i.is_published)).toBe(true);
  });
});

describe("authz", () => {
  it("requires auth for /me", async () => {
    const app = setupApp();
    const { res } = await api(app, "/api/v1/me");
    expect(res.status).toBe(401);
  });

  it("returns profile for authenticated user", async () => {
    const app = setupApp();
    const { res, json } = await api(app, "/api/v1/me", { user: "student" });
    expect(res.status).toBe(200);
    expect((json as { user: { email: string } }).user.email).toBe("student@neverlost.local");
  });

  it("blocks banned users from media access", async () => {
    const app = setupApp();
    const { res, json } = await api(app, "/api/v1/resources/MOCK-VID-001/access", {
      user: "banned",
    });
    expect(res.status).toBe(403);
    expect((json as { error: { code: string } }).error.code).toBe("BANNED");
  });

  it("blocks pending users from media access", async () => {
    const app = setupApp();
    const { res } = await api(app, "/api/v1/resources/MOCK-VID-001/access", {
      user: "pending",
    });
    expect(res.status).toBe(403);
  });

  it("allows approved users synthetic watch access", async () => {
    const app = setupApp();
    const { res, json } = await api(app, "/api/v1/resources/MOCK-VID-001/access?op=watch", {
      user: "student",
    });
    expect(res.status).toBe(200);
    expect((json as { allowed: boolean }).allowed).toBe(true);
  });

  it("denies unpublished real resource access", async () => {
    const app = setupApp();
    // pick first unpublished video from slim set
    const slim = JSON.parse(
      readFileSync(resolve(__dirname, "../fixtures/slim_catalogue.json"), "utf8"),
    ) as ResourceRecord[];
    const code = slim.find((r) => r.resource_type === "video")!.public_resource_code;
    const { res } = await api(app, `/api/v1/resources/${code}/access`, { user: "student" });
    expect(res.status).toBe(403);
  });
});

describe("admin", () => {
  it("forbids students from admin stats", async () => {
    const app = setupApp();
    const { res } = await api(app, "/api/v1/admin/statistics", { user: "student" });
    expect(res.status).toBe(403);
  });

  it("allows admin statistics", async () => {
    const app = setupApp();
    const { res, json } = await api(app, "/api/v1/admin/statistics", { user: "admin" });
    expect(res.status).toBe(200);
    expect((json as { totalUsers: number }).totalUsers).toBeGreaterThan(0);
  });

  it("approves pending user", async () => {
    const app = setupApp();
    const { res, json } = await api(
      app,
      "/api/v1/admin/users/00000000-0000-4000-8000-000000000003/status",
      {
        method: "PATCH",
        user: "admin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved" }),
      },
    );
    expect(res.status).toBe(200);
    expect((json as { user: { status: string } }).user.status).toBe("approved");
  });
});

describe("pagination", () => {
  it("paginates resources", async () => {
    const app = setupApp();
    const { json } = await api(app, "/api/v1/resources?page=1&pageSize=2");
    const body = json as { items: unknown[]; pageSize: number; total: number };
    expect(body.items.length).toBeLessThanOrEqual(2);
    expect(body.pageSize).toBe(2);
    expect(body.total).toBeGreaterThan(2);
  });
});

describe("catalogue integrity", () => {
  it("committed fixtures retain resources without private refs", () => {
    const slim = JSON.parse(
      readFileSync(resolve(__dirname, "../fixtures/slim_catalogue.json"), "utf8"),
    ) as ResourceRecord[];
    const mocks = JSON.parse(
      readFileSync(resolve(__dirname, "../fixtures/published_mocks.json"), "utf8"),
    ) as ResourceRecord[];
    expect(slim.length).toBeGreaterThan(0);
    expect(mocks.length).toBeGreaterThan(0);
    const blob = JSON.stringify([...slim, ...mocks]);
    expect(blob).not.toMatch(/google_drive_file_id/);
    expect(blob).not.toMatch(/private_storage_reference/);
  });

  const publicCataloguePath = resolve(__dirname, "../fixtures/public_catalogue.json");
  it.skipIf(!existsSync(publicCataloguePath))(
    "public fixture retains 2664 resources without private refs",
    () => {
      const full = JSON.parse(readFileSync(publicCataloguePath, "utf8")) as ResourceRecord[];
      expect(full.length).toBe(2664);
      const blob = JSON.stringify(full);
      expect(blob).not.toMatch(/google_drive_file_id/);
      expect(blob).not.toMatch(/private_storage_reference/);
    },
  );

  it("forbids synthetic auth in production env parse", async () => {
    const app = setupApp();
    const { res } = await api(app, "/api/v1/health", {
      env: testEnv({ ENVIRONMENT: "production", AUTH_MODE: "synthetic" }),
    });
    expect(res.status).toBe(500);
  });
});

describe("legacy lesson contract", () => {
  it("returns lesson payload without private video URL for unpublished", async () => {
    const app = setupApp();
    const { json } = await api(app, "/api/course/N1/kanji");
    const course = json as {
      sections: Array<{ lessons: Array<{ lessonId: number }> }>;
    };
    const lessonId = course.sections[0].lessons[0].lessonId;
    const { res, json: lesson } = await api(
      app,
      `/api/lesson/N1/kanji/${lessonId}`,
    );
    expect(res.status).toBe(200);
    expect((lesson as { videoUrl: string | null }).videoUrl).toBeNull();
  });
});
