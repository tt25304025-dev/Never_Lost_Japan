import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { resetBootstrapForTests } from "../src/bootstrap";
import { testEnv } from "./helpers";
import type { ResourceRecord, UserProfile } from "../src/types";

const env = testEnv();

const studentA: UserProfile = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "student-a@neverlost.local",
  fullName: "Student A",
  role: "student",
  status: "approved",
  googleSub: "sub-a",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  bannedAt: null,
  bannedReason: null,
  approvedAt: new Date().toISOString(),
};

const studentB: UserProfile = {
  ...studentA,
  id: "22222222-2222-4222-8222-222222222222",
  email: "student-b@neverlost.local",
  fullName: "Student B",
  googleSub: "sub-b",
};

const adminUser: UserProfile = {
  ...studentA,
  id: "33333333-3333-4333-8333-333333333333",
  email: "admin@neverlost.local",
  fullName: "Admin",
  role: "admin",
  status: "administrator",
  googleSub: "sub-admin",
};

const sampleResources: ResourceRecord[] = [
  {
    resource_id: "res-vid-1",
    public_resource_code: "vid_n1_01",
    resource_type: "video",
    japanese_title: "理由を表す表現",
    english_title: "Giving reasons",
    search_aliases: ["reasons"],
    jlpt_level: "N1",
    jlpt_levels: ["N1"],
    category: "JLPT",
    subcategory: "Grammar",
    course: { slug: "nihongo-mori", title: "Nihongo Mori" },
    section: { id: "grammar", title: "Grammar" },
    teaching_order: { course_order: 1, section_order: 1, lesson_order: 1 },
    title_confidence: "high",
    review_status: "approved",
    distribution_rights_status: "verified_approved",
    publication_eligible: true,
    is_published: true,
    storage_provider: "synthetic",
    has_storage_ref: true,
    source_lesson: null,
  },
  {
    resource_id: "res-pdf-1",
    public_resource_code: "pdf_n5_01",
    resource_type: "pdf",
    japanese_title: "漢字練習",
    english_title: "Kanji Practice",
    search_aliases: ["kanji"],
    jlpt_level: "N5",
    jlpt_levels: ["N5"],
    category: "JLPT",
    subcategory: null,
    course: null,
    section: null,
    teaching_order: null,
    title_confidence: "high",
    review_status: "approved",
    distribution_rights_status: "verified_approved",
    publication_eligible: true,
    is_published: true,
    storage_provider: "synthetic",
    has_storage_ref: true,
    source_lesson: null,
  },
  {
    resource_id: "res-other-1",
    public_resource_code: "pdf_other_01",
    resource_type: "pdf",
    japanese_title: "生活ガイド",
    english_title: "Daily Life Guide",
    search_aliases: ["life"],
    jlpt_level: null,
    jlpt_levels: [],
    category: "DAILY_LIFE",
    subcategory: null,
    course: null,
    section: null,
    teaching_order: null,
    title_confidence: "high",
    review_status: "approved",
    distribution_rights_status: "verified_approved",
    publication_eligible: true,
    is_published: true,
    storage_provider: "synthetic",
    has_storage_ref: true,
    source_lesson: null,
  },
];

function req(path: string, user?: UserProfile, init?: RequestInit) {
  const app = createApp();
  const headers = new Headers(init?.headers);
  if (user) {
    headers.set(
      "X-Test-User",
      JSON.stringify({
        sub: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      }),
    );
  }
  if (init?.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return app.request(path, { ...init, headers }, env);
}

describe("learner experience API", () => {
  beforeEach(() => {
    resetBootstrapForTests(sampleResources, [studentA, studentB, adminUser]);
  });

  it("tracks completion, bookmark, and resume position independently per account", async () => {
    // Bookmark and mark completed
    const r1 = await req("/api/v1/learner/resources/vid_n1_01/state", studentA, {
      method: "PUT",
      body: JSON.stringify({ isBookmarked: true, isCompleted: true, resumePositionSeconds: 130 }),
    });
    expect(r1.status).toBe(200);
    const d1 = (await r1.json()) as { state: { isBookmarked: boolean; isCompleted: boolean; resumePositionSeconds: number } };
    expect(d1.state.isBookmarked).toBe(true);
    expect(d1.state.isCompleted).toBe(true);
    expect(d1.state.resumePositionSeconds).toBe(130);

    // Completed item leaves Continue Learning, stays in History & Bookmarks
    const cont = await req("/api/v1/learner/continue", studentA);
    const contData = (await cont.json()) as { items: unknown[] };
    expect(contData.items).toHaveLength(0);

    const hist = await req("/api/v1/learner/history", studentA);
    const histData = (await hist.json()) as { items: unknown[] };
    expect(histData.items).toHaveLength(1);

    // Remove bookmark -> completion remains
    const r2 = await req("/api/v1/learner/resources/vid_n1_01/state", studentA, {
      method: "PUT",
      body: JSON.stringify({ isBookmarked: false }),
    });
    const d2 = (await r2.json()) as { state: { isBookmarked: boolean; isCompleted: boolean } };
    expect(d2.state.isBookmarked).toBe(false);
    expect(d2.state.isCompleted).toBe(true);

    // Student B has isolated state
    const histB = await req("/api/v1/learner/history", studentB);
    const histBData = (await histB.json()) as { items: unknown[] };
    expect(histBData.items).toHaveLength(0);
  });

  it("supports threaded comments with author checks and resource isolation", async () => {
    const c1 = await req("/api/v1/resources/vid_n1_01/comments", studentA, {
      method: "POST",
      body: JSON.stringify({ body: "When should I use ので?" }),
    });
    expect(c1.status).toBe(201);
    const { comment } = (await c1.json()) as { comment: { id: string } };

    // Student B replies
    const c2 = await req("/api/v1/resources/vid_n1_01/comments", studentB, {
      method: "POST",
      body: JSON.stringify({ body: "For a softer explanation.", parentId: comment.id }),
    });
    expect(c2.status).toBe(201);

    // Cross-resource parentId rejected
    const badReply = await req("/api/v1/resources/pdf_n5_01/comments", studentB, {
      method: "POST",
      body: JSON.stringify({ body: "Wrong resource", parentId: comment.id }),
    });
    expect(badReply.status).toBe(400);

    // Student B cannot edit Student A's comment
    const badEdit = await req(`/api/v1/comments/${comment.id}`, studentB, {
      method: "PATCH",
      body: JSON.stringify({ body: "Hijacked" }),
    });
    expect(badEdit.status).toBe(403);
  });

  it("routes technical bug reports privately to admin and updates status", async () => {
    const repRes = await req("/api/v1/resources/pdf_n5_01/bug-reports", studentA, {
      method: "POST",
      body: JSON.stringify({ issueType: "pdf_wont_open", details: "Blank page on page 12", pdfPage: 12 }),
    });
    expect(repRes.status).toBe(201);
    const { report } = (await repRes.json()) as { report: { id: string } };

    // Student cannot read admin bug queue
    const forbidden = await req("/api/v1/admin/bug-reports", studentA);
    expect(forbidden.status).toBe(403);

    // Admin transitions Open -> In progress -> Resolved
    const patchRes = await req(`/api/v1/admin/bug-reports/${report.id}`, adminUser, {
      method: "PATCH",
      body: JSON.stringify({ status: "in_progress" }),
    });
    expect(patchRes.status).toBe(200);
    const updated = (await patchRes.json()) as { report: { status: string } };
    expect(updated.report.status).toBe("in_progress");
  });

  it("validates submissions and keeps approved submissions unpublished", async () => {
    // Missing permission confirmation fails
    const bad = await req("/api/v1/submissions", studentA, {
      method: "POST",
      body: JSON.stringify({
        resourceType: "pdf",
        title: "Test PDF",
        jlptLevel: "N5",
        sourceRights: "Original",
        permissionConfirmed: false,
        filename: "test.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
      }),
    });
    expect(bad.status).toBe(400);

    // Valid submission starts pending_review + pending_upload
    const ok = await req("/api/v1/submissions", studentA, {
      method: "POST",
      body: JSON.stringify({
        resourceType: "pdf",
        title: "Unique Community Workbook",
        jlptLevel: "N5",
        sourceRights: "Original author",
        permissionConfirmed: true,
        filename: "workbook.pdf",
        mimeType: "application/pdf",
        sizeBytes: 12,
      }),
    });
    expect(ok.status).toBe(201);
    const { submission } = (await ok.json()) as {
      submission: { id: string; status: string; uploadStatus: string };
    };
    expect(submission.status).toBe("pending_review");
    expect(submission.uploadStatus).toBe("pending_upload");

    // Admin CANNOT approve before the file is actually uploaded
    const prematureRev = await req(`/api/v1/admin/submissions/${submission.id}/review`, adminUser, {
      method: "POST",
      body: JSON.stringify({ decision: "approve" }),
    });
    expect(prematureRev.status).toBe(400);

    // Init upload -> PUT actual bytes -> upload-complete
    const initRes = await req(`/api/v1/submissions/${submission.id}/upload-init`, studentA, {
      method: "POST",
    });
    expect(initRes.status).toBe(200);
    const initData = (await initRes.json()) as { uploadUrl: string; storageProvider: string };
    expect(initData.storageProvider).toBe("local_test_storage");

    const pdfBytes = new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
    const putRes = await req(initData.uploadUrl, studentA, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: pdfBytes,
    });
    expect(putRes.status).toBe(200);

    const completeRes = await req(`/api/v1/submissions/${submission.id}/upload-complete`, studentA, {
      method: "POST",
    });
    expect(completeRes.status).toBe(200);
    const completeData = (await completeRes.json()) as { submission: { uploadStatus: string } };
    expect(completeData.submission.uploadStatus).toBe("uploaded");

    // Admin can preview the uploaded file
    const previewRes = await req(`/api/v1/admin/submissions/${submission.id}/preview`, adminUser);
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers.get("Content-Type")).toBe("application/pdf");

    // Admin approves -> status is approved, NOT published
    const rev = await req(`/api/v1/admin/submissions/${submission.id}/review`, adminUser, {
      method: "POST",
      body: JSON.stringify({ decision: "approve" }),
    });
    expect(rev.status).toBe(200);
    const revData = (await rev.json()) as { submission: { status: string } };
    expect(revData.submission.status).toBe("approved");

    // Not in learner search
    const search = await req("/api/v1/search?q=Unique+Community+Workbook", studentA);
    const searchData = (await search.json()) as { items: unknown[] };
    expect(searchData.items).toHaveLength(0);
  });

  it("filters Other Resources level without exposing JLPT items", async () => {
    const res = await req("/api/v1/search?type=pdf&level=other", studentA);
    expect(res.status).toBe(200);
    const data = (await res.json()) as { items: Array<{ public_resource_code: string }> };
    expect(data.items.map((i) => i.public_resource_code)).toEqual(["pdf_other_01"]);
  });
});
