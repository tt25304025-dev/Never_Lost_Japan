import { afterEach, describe, expect, it, vi } from "vitest";
import publishedMocks from "../fixtures/published_mocks.json";
import slimCatalogue from "../fixtures/slim_catalogue.json";
import type { ResourceRecord } from "../src/types";
import { getStore } from "../src/repositories/memory-store";
import { clearLocalPrivateStorage, setLocalPrivateStorage } from "../src/media/private-storage";
import { api, setupApp, testEnv } from "./helpers";

const fileId = "testFileId_01";
const delivery = testEnv({
  MEDIA_DELIVERY_ENABLED: "true",
  GOOGLE_DRIVE_ACCESS_TOKEN: "drive-test-token",
  MEDIA_CAPABILITY_SECRET: "capability-test-secret",
  MEDIA_PILOT_RESOURCE_CODES: "DRIVE-VID-001",
  MEDIA_PILOT_ACCOUNT_EMAILS: "student@neverlost.local",
});


function driveResource(overrides: Partial<ResourceRecord> = {}): ResourceRecord {
  const base = (publishedMocks as ResourceRecord[]).find((row) => row.public_resource_code === "MOCK-VID-001")!;
  return {
    ...base,
    resource_id: "11111111-1111-4111-8111-111111111111",
    public_resource_code: "DRIVE-VID-001",
    storage_provider: "google_drive",
    download_allowed: true,
    ...overrides,
  };
}

function mount(resource = driveResource()) {
  const app = setupApp([...(slimCatalogue as ResourceRecord[]), ...(publishedMocks as ResourceRecord[]), resource]);
  setLocalPrivateStorage(resource.resource_id, { file_id: fileId, folder: "private-folder" });
  return app;
}

function stubDrive(status = 206) {
  const calls: Array<{ url: string; range: string | null; auth: string | null }> = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    calls.push({ url, range: headers.get("Range"), auth: headers.get("Authorization") });
    if (status === 404 || status === 500) return new Response("missing", { status });
    const body = new Uint8Array(64).fill(7);
    const range = headers.get("Range");
    const match = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null;
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Number(match[2]) : body.byteLength - 1;
      return new Response(body.slice(start, end + 1), {
        status: 206,
        headers: {
          "Content-Type": "video/mp4",
          "Content-Length": String(end - start + 1),
          "Content-Range": `bytes ${start}-${end}/${body.byteLength}`,
        },
      });
    }
    return new Response(body, {
      status: 200,
      headers: { "Content-Type": "video/mp4", "Content-Length": String(body.byteLength) },
    });
  });
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  clearLocalPrivateStorage();
});

describe("Google Drive media provider", () => {
  it("keeps Drive delivery disabled by default and never returns a file ID", async () => {
    const app = mount();
    const denied = await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { user: "student" });
    expect(denied.res.status).toBe(403);
    expect(denied.text).not.toContain(fileId);
    expect((await api(app, "/api/v1/media/drive/DRIVE-VID-001?op=watch&grant=x", { user: "student" })).res.status).toBe(404);
  });

  it("issues a short-lived capability and serves range requests for seeking", async () => {
    const calls = stubDrive();
    const app = mount();
    const grant = await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { user: "admin", env: delivery });
    expect(grant.res.status).toBe(200);
    const capability = (grant.json as { capability: { url: string; expiresInSeconds: number; kind: string } }).capability;
    expect(capability.kind).toBe("provider_reference");
    expect(capability.expiresInSeconds).toBe(120);
    expect(capability.url).toMatch(/^\/api\/v1\/media\/drive\/DRIVE-VID-001\?op=watch&grant=/);
    expect(JSON.stringify(grant.json)).not.toContain(fileId);
    expect(JSON.stringify(grant.json)).not.toContain("drive-test-token");

    const ranged = await api(app, capability.url, { env: delivery, headers: { Range: "bytes=10-19" } });
    expect(ranged.res.status).toBe(206);
    expect(ranged.res.headers.get("Accept-Ranges")).toBe("bytes");
    expect(ranged.res.headers.get("Content-Type")).toBe("video/mp4");
    expect(ranged.res.headers.get("Content-Range")).toBe("bytes 10-19/64");
    expect(ranged.res.headers.get("Content-Length")).toBe("10");
    expect(calls[0]?.range).toBe("bytes=10-19");
    expect(calls[0]?.url).toContain(fileId);
    expect(calls[0]?.auth).toBe("Bearer drive-test-token");
    expect(ranged.text).not.toContain(fileId);
  });

  it("denies pending, banned, expired, mismatched, and download-restricted access", async () => {
    stubDrive();
    const app = mount();
    expect((await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { user: "pending", env: delivery })).res.status).toBe(403);
    expect((await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { user: "banned", env: delivery })).json)
      .toMatchObject({ error: { code: "BANNED" } });

    const grant = await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { user: "student", env: delivery });
    const url = (grant.json as { capability: { url: string; expiresInSeconds: number } }).capability.url;
    expect((await api(app, url, { user: "admin", env: delivery })).res.status).toBe(403);

    const student = [...getStore().users.values()].find((profile) => profile.email === "student@neverlost.local")!;
    getStore().users.set(student.id, { ...student, status: "banned" });
    expect((await api(app, url, { env: delivery })).json).toMatchObject({ error: { code: "BANNED" } });
    getStore().users.set(student.id, student);

    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 121_000);
    expect((await api(app, url, { env: delivery })).res.status).toBe(401);
    vi.restoreAllMocks();

    mount(driveResource({ download_allowed: false }));
    expect((await api(app, "/api/v1/resources/DRIVE-VID-001/download", { user: "student", env: delivery })).json)
      .toMatchObject({ error: { code: "DOWNLOAD_NOT_ALLOWED" } });
  });

  it("allows an explicitly permitted download and maps provider failures without leaking IDs", async () => {
    stubDrive();
    const app = mount();
    const grant = await api(app, "/api/v1/resources/DRIVE-VID-001/download", { user: "student", env: delivery });
    expect(grant.res.status).toBe(200);
    const url = (grant.json as { capability: { url: string } }).capability.url;
    const file = await api(app, url, { user: "student", env: delivery });
    expect(file.res.status).toBe(200);
    expect(file.res.headers.get("Content-Disposition")).toBe('attachment; filename="DRIVE-VID-001.mp4"');

    stubDrive(404);
    const missing = await api(app, url, { user: "student", env: delivery });
    expect(missing.res.status).toBe(404);
    expect(missing.text).not.toContain(fileId);

    stubDrive(500);
    const failed = await api(app, url, { user: "student", env: delivery });
    expect(failed.res.status).toBe(503);
    expect(failed.text).not.toContain(fileId);
  });

  it("renews a watch capability so playback can continue past 120 seconds", async () => {
    stubDrive();
    const app = mount();
    const started = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(started);
    const grant = await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { user: "student", env: delivery });
    const original = (grant.json as { capability: { url: string } }).capability.url;
    const token = new URL(original, "http://localhost").searchParams.get("grant")!;

    vi.spyOn(Date, "now").mockReturnValue(started + 90_000);
    const renewed = await api(app, `/api/v1/resources/DRIVE-VID-001/capability/renew?grant=${encodeURIComponent(token)}`, {
      user: "student",
      env: delivery,
    });
    expect(renewed.res.status).toBe(200);
    const next = (renewed.json as { capability: { url: string } }).capability.url;
    expect(JSON.stringify(renewed.json)).not.toContain(fileId);

    vi.spyOn(Date, "now").mockReturnValue(started + 121_000);
    expect((await api(app, original, { env: delivery, headers: { Range: "bytes=0-7" } })).res.status).toBe(401);
    const continued = await api(app, next, { env: delivery, headers: { Range: "bytes=20-27" } });
    expect(continued.res.status).toBe(206);
    expect(continued.res.headers.get("Content-Range")).toBe("bytes 20-27/64");
  });

  it("denies guests, tampered grants, and approved accounts outside the pilot allowlist", async () => {
    stubDrive();
    const app = mount();
    expect((await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { env: delivery })).res.status).toBe(401);
    const grant = await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { user: "student", env: delivery });
    const url = (grant.json as { capability: { url: string } }).capability.url;
    const parsed = new URL(url, "http://localhost");
    const grantToken = parsed.searchParams.get("grant")!;
    const [body, signature] = grantToken.split(".");
    const flipped = `${signature[0] === "A" ? "B" : "A"}${signature.slice(1)}`;
    parsed.searchParams.set("grant", `${body}.${flipped}`);
    expect((await api(app, `${parsed.pathname}${parsed.search}`, { env: delivery })).res.status).toBe(401);

    const restricted = testEnv({
      ...delivery,
      MEDIA_PILOT_ACCOUNT_EMAILS: "pilot@neverlost.local",
    });
    expect((await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { user: "student", env: restricted })).res.status).toBe(403);
    expect((await api(app, "/api/v1/resources/DRIVE-VID-001/access?op=watch", { user: "admin", env: restricted })).res.status).toBe(200);
  });

  it("denies unpublished Drive resources to students while allowing private admin preview", async () => {
    stubDrive();
    const unpublished = driveResource({
      resource_id: "22222222-2222-4222-8222-222222222222",
      public_resource_code: "VID-N1-KANJI-999",
      is_published: false,
      publication_eligible: false,
      distribution_rights_status: "unverified",
      review_status: "pending_review",
      download_allowed: false,
    });
    const app = mount(unpublished);
    const prodCatalogue = testEnv({ ...delivery, DEV_EXPOSE_CATALOGUE_METADATA: "false" });
    const studentDenied = await api(app, "/api/v1/resources/VID-N1-KANJI-999/access?op=watch", { user: "student", env: prodCatalogue });
    expect(studentDenied.json).toMatchObject({ error: { code: "NOT_PUBLISHED" } });
    expect((await api(app, "/api/v1/resources/VID-N1-KANJI-999", { user: "student", env: prodCatalogue })).res.status).toBe(404);

    const adminResource = await api(app, "/api/v1/resources/VID-N1-KANJI-999", { user: "admin", env: prodCatalogue });
    expect(adminResource.res.status).toBe(200);
    const adminGrant = await api(app, "/api/v1/resources/VID-N1-KANJI-999/access?op=watch", { user: "admin", env: delivery });
    expect(adminGrant.res.status).toBe(200);
    const url = (adminGrant.json as { capability: { url: string } }).capability.url;
    const ranged = await api(app, url, { env: delivery, headers: { Range: "bytes=0-15" } });
    expect(ranged.res.status).toBe(206);

    const adminDownloadDenied = await api(app, "/api/v1/resources/VID-N1-KANJI-999/download", { user: "admin", env: delivery });
    expect(adminDownloadDenied.json).toMatchObject({ error: { code: "DOWNLOAD_NOT_ALLOWED" } });
  });

  it("bulk-publishes only distribution-rights-cleared videos and leaves unverified videos unpublished", async () => {
    const cleared = driveResource({
      resource_id: "33333333-3333-4333-8333-333333333333",
      public_resource_code: "VID-N1-CLEARED-001",
      is_published: false,
      publication_eligible: true,
      distribution_rights_status: "verified_approved",
      review_status: "renamed_verified",
    });
    const unverified = driveResource({
      resource_id: "44444444-4444-4444-8444-444444444444",
      public_resource_code: "VID-N1-UNVERIFIED-001",
      is_published: false,
      publication_eligible: false,
      distribution_rights_status: "unverified",
      review_status: "renamed_verified",
    });
    const app = setupApp([...(slimCatalogue as ResourceRecord[]), ...(publishedMocks as ResourceRecord[]), cleared, unverified]);

    expect((await api(app, "/api/v1/admin/resources/bulk-publish-videos", { method: "POST", user: "student" })).res.status).toBe(403);
    const bulk = await api(app, "/api/v1/admin/resources/bulk-publish-videos", { method: "POST", user: "admin" });
    expect(bulk.res.status).toBe(200);
    expect(bulk.json).toMatchObject({ publishedCount: 1 });
    const prodCatalogue = testEnv({ DEV_EXPOSE_CATALOGUE_METADATA: "false" });
    expect((await api(app, "/api/v1/resources/VID-N1-CLEARED-001", { user: "student", env: prodCatalogue })).res.status).toBe(200);
    expect((await api(app, "/api/v1/resources/VID-N1-UNVERIFIED-001", { user: "student", env: prodCatalogue })).res.status).toBe(404);
  });
});
