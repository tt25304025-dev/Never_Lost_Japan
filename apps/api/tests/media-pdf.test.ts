import { afterEach, describe, expect, it, vi } from "vitest";
import publishedMocks from "../fixtures/published_mocks.json";
import slimCatalogue from "../fixtures/slim_catalogue.json";
import type { ResourceRecord } from "../src/types";
import { getStore } from "../src/repositories/memory-store";
import { clearLocalPrivateStorage, setLocalPrivateStorage } from "../src/media/private-storage";
import { clearLocalMediaBytes, setLocalMediaBytes } from "../src/media/pdf-delivery";
import { api, setupApp, testEnv } from "./helpers";

const delivery = testEnv({
  MEDIA_DELIVERY_ENABLED: "true",
  GOOGLE_DRIVE_ACCESS_TOKEN: "drive-test-token",
  MEDIA_CAPABILITY_SECRET: "capability-test-secret",
  PDF_STORAGE_PROVIDER: "local_filesystem",
  MEDIA_PILOT_RESOURCE_CODES: "PILOT-PDF-001",
  MEDIA_PILOT_ACCOUNT_EMAILS: "student@neverlost.local",
});


const pdfBytes = new TextEncoder().encode("%PDF-1.4\n% synthetic pilot fixture\n%%EOF\n");

function pdfResource(overrides: Partial<ResourceRecord> = {}): ResourceRecord {
  const base = (publishedMocks as ResourceRecord[]).find((row) => row.public_resource_code === "MOCK-PDF-001")!;
  return {
    ...base,
    resource_id: "22222222-2222-4222-8222-222222222222",
    public_resource_code: "PILOT-PDF-001",
    storage_provider: "local_filesystem",
    download_allowed: true,
    ...overrides,
  };
}

function mount(resource = pdfResource()) {
  const app = setupApp([...(slimCatalogue as ResourceRecord[]), ...(publishedMocks as ResourceRecord[]), resource]);
  setLocalPrivateStorage(resource.resource_id, { sha256: "ce7148ca0a081f599506c9d592e514f9c59a9f33944a04eff5bcb19971588f61", path: "private/pilot.pdf" });
  setLocalMediaBytes(resource.resource_id, pdfBytes);
  return app;
}

afterEach(() => {
  vi.restoreAllMocks();
  clearLocalPrivateStorage();
  clearLocalMediaBytes();
});

describe("PDF provider delivery", () => {
  it("keeps PDF delivery disabled by default and never returns a private path", async () => {
    const app = mount();
    const denied = await api(app, "/api/v1/resources/PILOT-PDF-001/access?op=read", { user: "student" });
    expect(denied.res.status).toBe(403);
    expect(denied.text).not.toContain("private/pilot.pdf");
    expect((await api(app, "/api/v1/media/pdf/PILOT-PDF-001?op=read&grant=x", { user: "student" })).res.status).toBe(404);
  });

  it("reads, ranges, and downloads an authorized PDF", async () => {
    const app = mount();
    const grant = await api(app, "/api/v1/resources/PILOT-PDF-001/access?op=read", { user: "admin", env: delivery });
    expect(grant.res.status).toBe(200);
    const url = (grant.json as { capability: { url: string } }).capability.url;
    expect(JSON.stringify(grant.json)).not.toContain("private/pilot.pdf");
    const full = await api(app, url, { env: delivery });
    expect(full.res.status).toBe(200);
    expect(full.res.headers.get("Content-Type")).toBe("application/pdf");
    expect(full.res.headers.get("Accept-Ranges")).toBe("bytes");
    expect(full.text.startsWith("%PDF-1.4")).toBe(true);

    const ranged = await api(app, url, { env: delivery, headers: { Range: "bytes=0-7" } });
    expect(ranged.res.status).toBe(206);
    expect(ranged.res.headers.get("Content-Range")).toBe(`bytes 0-7/${pdfBytes.byteLength}`);
    expect(ranged.text).toBe("%PDF-1.4");

    const download = await api(app, "/api/v1/resources/PILOT-PDF-001/download", { user: "student", env: delivery });
    const file = await api(app, (download.json as { capability: { url: string } }).capability.url, { user: "student", env: delivery });
    expect(file.res.status).toBe(200);
    expect(file.res.headers.get("Content-Disposition")).toBe('attachment; filename="PILOT-PDF-001.pdf"');
  });

  it("denies pending, banned, expired, and download-restricted PDF access", async () => {
    const app = mount();
    expect((await api(app, "/api/v1/resources/PILOT-PDF-001/access?op=read", { user: "pending", env: delivery })).res.status).toBe(403);
    expect((await api(app, "/api/v1/resources/PILOT-PDF-001/access?op=read", { user: "banned", env: delivery })).json)
      .toMatchObject({ error: { code: "BANNED" } });

    const grant = await api(app, "/api/v1/resources/PILOT-PDF-001/access?op=read", { user: "student", env: delivery });
    const url = (grant.json as { capability: { url: string } }).capability.url;
    const student = [...getStore().users.values()].find((profile) => profile.email === "student@neverlost.local")!;
    getStore().users.set(student.id, { ...student, status: "banned" });
    expect((await api(app, url, { env: delivery })).json).toMatchObject({ error: { code: "BANNED" } });
    getStore().users.set(student.id, student);

    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 121_000);
    expect((await api(app, url, { env: delivery })).res.status).toBe(401);
    vi.restoreAllMocks();

    mount(pdfResource({ download_allowed: false }));
    expect((await api(app, "/api/v1/resources/PILOT-PDF-001/download", { user: "student", env: delivery })).json)
      .toMatchObject({ error: { code: "DOWNLOAD_NOT_ALLOWED" } });
  });

  it("renews a capability so reading can continue after the original 120 second lifetime", async () => {
    const app = mount();
    const started = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(started);
    const grant = await api(app, "/api/v1/resources/PILOT-PDF-001/access?op=read", { user: "student", env: delivery });
    const original = (grant.json as { capability: { url: string } }).capability.url;
    const token = new URL(original, "http://localhost").searchParams.get("grant")!;

    vi.spyOn(Date, "now").mockReturnValue(started + 90_000);
    const renewed = await api(app, `/api/v1/resources/PILOT-PDF-001/capability/renew?grant=${encodeURIComponent(token)}`, {
      user: "student",
      env: delivery,
    });
    expect(renewed.res.status).toBe(200);
    const next = (renewed.json as { capability: { url: string } }).capability.url;
    expect(next).not.toBe(original);

    vi.spyOn(Date, "now").mockReturnValue(started + 121_000);
    expect((await api(app, original, { env: delivery })).res.status).toBe(401);
    const continued = await api(app, next, { env: delivery, headers: { Range: "bytes=0-3" } });
    expect(continued.res.status).toBe(206);
    expect(continued.text).toBe("%PDF");

    expect((await api(app, `/api/v1/resources/PILOT-PDF-001/capability/renew?grant=${encodeURIComponent(token)}`, {
      user: "student",
      env: delivery,
    })).res.status).toBe(401);
    expect((await api(app, `/api/v1/resources/PILOT-PDF-001/capability/renew?grant=${encodeURIComponent(token)}`, {
      user: "admin",
      env: delivery,
    })).res.status).toBe(401);
  });
});
