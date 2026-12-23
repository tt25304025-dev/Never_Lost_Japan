import { describe, expect, it } from "vitest";
import { api, setupApp, testEnv } from "./helpers";
import type { ResourceRecord } from "../src/types";

const unpublishedVideo: ResourceRecord = {
  resource_id: "00000000-0000-4000-8000-000000009001",
  public_resource_code: "ADMIN-PREVIEW-N1-1",
  resource_type: "video",
  japanese_title: "非公開N1文法ビデオ",
  english_title: "Unpublished N1 Grammar Video",
  search_aliases: ["Admin Preview N1"],
  jlpt_level: "N1",
  jlpt_levels: ["N1"],
  category: "UnpublishedVideoCategory",
  subcategory: "GrammarPreview",
  course: { slug: "admin-preview-grammar", title: "Admin Preview Grammar" },
  section: { id: "1", title: "Section 1" },
  teaching_order: { course_order: 1, section_order: 1, lesson_order: 1 },
  title_confidence: "verified",
  review_status: "pending_review",
  distribution_rights_status: "unverified",
  publication_eligible: false,
  is_published: false,
  download_allowed: false,
  storage_provider: "google_drive",
  has_storage_ref: true,
  source_lesson: {
    jlpt_level: "N1",
    course_slug: "admin-preview-grammar",
    course_title: "Admin Preview Grammar",
    source_lesson_id: 9001,
    section_id: "1",
    section_title: "Section 1",
    course_order: 1,
    section_order: 1,
    lesson_order: 1,
    number_str: "01",
    pdf_open_status: null,
    repair_on_open: null,
    open_error: null,
    library_id: null,
    display_title: null,
  },
};

const unpublishedPdf: ResourceRecord = {
  resource_id: "00000000-0000-4000-8000-000000009002",
  public_resource_code: "ADMIN-PREVIEW-PDF-1",
  resource_type: "pdf",
  japanese_title: "非公開PDF資料",
  english_title: "Unpublished PDF Material",
  search_aliases: [],
  jlpt_level: "N2",
  jlpt_levels: ["N2"],
  category: "UnpublishedPdfCategory",
  subcategory: null,
  course: null,
  section: null,
  teaching_order: null,
  title_confidence: "verified",
  review_status: "pending_review",
  distribution_rights_status: "unverified",
  publication_eligible: false,
  is_published: false,
  download_allowed: false,
  storage_provider: "local_filesystem",
  has_storage_ref: false,
  source_lesson: null,
};

describe("administrator catalogue visibility and isolation", () => {
  const prodLikeEnv = () => testEnv({ DEV_EXPOSE_CATALOGUE_METADATA: "false" });

  it("exposes unpublished videos and PDFs to authenticated administrators but hides them from guests and students", async () => {
    const app = setupApp([unpublishedVideo, unpublishedPdf]);
    const env = prodLikeEnv();

    // Guest cannot see unpublished resources anywhere
    const guestSearch = await api(app, "/api/v1/search?q=ADMIN-PREVIEW", { env });
    expect(guestSearch.res.status).toBe(200);
    expect((guestSearch.json as { total: number }).total).toBe(0);

    const guestPdfs = await api(app, "/api/v1/pdfs", { env });
    expect((guestPdfs.json as { total: number }).total).toBe(0);

    const guestFilters = await api(app, "/api/v1/resource-filters", { env });
    expect((guestFilters.json as { categories: unknown[] }).categories).toHaveLength(0);

    const guestDetail = await api(app, "/api/v1/resources/ADMIN-PREVIEW-N1-1", { env });
    expect(guestDetail.res.status).toBe(404);

    const guestJlpt = await api(app, "/api/jlpt/N1", { env });
    expect(guestJlpt.res.status).toBe(404);

    // Approved student also cannot see unpublished resources
    const studentSearch = await api(app, "/api/v1/search?q=ADMIN-PREVIEW", { user: "student", env });
    expect((studentSearch.json as { total: number }).total).toBe(0);

    const studentDetail = await api(app, "/api/v1/resources/ADMIN-PREVIEW-N1-1", { user: "student", env });
    expect(studentDetail.res.status).toBe(404);

    const studentAccess = await api(app, "/api/v1/resources/ADMIN-PREVIEW-N1-1/access?op=watch", { user: "student", env });
    expect(studentAccess.res.status).toBe(403);

    // Administrator sees unpublished videos, PDFs, filters, JLPT courses, and lessons
    const adminSearch = await api(app, "/api/v1/search?q=ADMIN-PREVIEW", { user: "admin", env });
    expect(adminSearch.res.status).toBe(200);
    expect((adminSearch.json as { total: number }).total).toBe(2);

    const adminPdfs = await api(app, "/api/v1/pdfs", { user: "admin", env });
    expect(adminPdfs.res.status).toBe(200);
    expect((adminPdfs.json as { total: number }).total).toBe(1);

    const adminFilters = await api(app, "/api/v1/resource-filters", { user: "admin", env });
    expect(adminFilters.res.status).toBe(200);
    expect((adminFilters.json as { categories: { category: string }[] }).categories.map((c) => c.category))
      .toContain("UnpublishedVideoCategory");

    const adminDetail = await api(app, "/api/v1/resources/ADMIN-PREVIEW-N1-1", { user: "admin", env });
    expect(adminDetail.res.status).toBe(200);

    const adminJlpt = await api(app, "/api/jlpt/N1", { user: "admin", env });
    expect(adminJlpt.res.status).toBe(200);
    expect((adminJlpt.json as { courses: { slug: string }[] }).courses.map((c) => c.slug))
      .toContain("admin-preview-grammar");

    const adminLesson = await api(app, "/api/lesson/N1/admin-preview-grammar/9001", { user: "admin", env });
    expect(adminLesson.res.status).toBe(200);
    expect((adminLesson.json as { isPublished: boolean }).isPublished).toBe(false);

    // Admin preview cannot bypass download_allowed=false
    const adminDownload = await api(app, "/api/v1/resources/ADMIN-PREVIEW-N1-1/download", { user: "admin", env });
    expect(adminDownload.res.status).toBe(403);
  });
});
