import { AppError } from "../lib/errors";
import type { AppEnv } from "../lib/env";
import { driveAccessToken, resetDriveTokenCache } from "./drive-auth";

const driveId = /^[A-Za-z0-9_-]{1,200}$/;

export function assertDriveFileId(value: unknown): string {
  if (typeof value !== "string" || !driveId.test(value)) {
    throw new AppError("MEDIA_UNAVAILABLE", "Media reference is unavailable", 503);
  }
  return value;
}

function providerFailure(status: number): never {
  if (status === 404) throw new AppError("NOT_FOUND", "Media object is unavailable", 404);
  if (status === 416) throw new AppError("RANGE_NOT_SATISFIABLE", "Requested range is not satisfiable", 416);
  if (status === 401 || status === 403) throw new AppError("MEDIA_UNAVAILABLE", "Media provider authorization failed", 503);
  throw new AppError("MEDIA_UNAVAILABLE", "Media provider request failed", 503);
}

async function fetchDrive(fileId: string, token: string, range: string | undefined, fetchImpl: typeof fetch) {
  const headers = new Headers({ Authorization: `Bearer ${token}` });
  if (range && /^bytes=(\d*)-(\d*)$/.test(range)) headers.set("Range", range);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    return await fetchImpl(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      { headers, signal: controller.signal },
    );
  } catch {
    throw new AppError("MEDIA_UNAVAILABLE", "Media provider request timed out", 503);
  } finally {
    clearTimeout(timer);
  }
}

export async function proxyDriveMedia(options: {
  fileId: string;
  env: AppEnv;
  range?: string;
  download: boolean;
  code: string;
  filenameExtension?: string;
  fetchImpl?: typeof fetch;
}) {
  const fileId = assertDriveFileId(options.fileId);
  const fetchImpl = options.fetchImpl ?? fetch;
  let token = await driveAccessToken(options.env, { fetchImpl });
  let upstream = await fetchDrive(fileId, token, options.range, fetchImpl);
  if (upstream.status === 401) {
    resetDriveTokenCache();
    token = await driveAccessToken(options.env, { fetchImpl, force: true });
    upstream = await fetchDrive(fileId, token, options.range, fetchImpl);
  }
  if (!upstream.ok && upstream.status !== 206) providerFailure(upstream.status);

  const out = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Content-Type": upstream.headers.get("Content-Type") || "video/mp4",
  });
  for (const name of ["Content-Length", "Content-Range"]) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  if (options.download) {
    const filename = options.code.replace(/[^A-Za-z0-9_-]/g, "_");
    out.set("Content-Disposition", `attachment; filename="${filename}.${options.filenameExtension ?? "mp4"}"`);
  }
  return new Response(upstream.body, { status: upstream.status, headers: out });
}
