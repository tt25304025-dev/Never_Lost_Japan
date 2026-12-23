import { AppError } from "../lib/errors";

const localBytes = new Map<string, Uint8Array>();

export function setLocalMediaBytes(resourceId: string, bytes: Uint8Array) {
  localBytes.set(resourceId, bytes);
}

export function clearLocalMediaBytes() {
  localBytes.clear();
}

export function localMediaBytes(resourceId: string) {
  return localBytes.get(resourceId) ?? null;
}

export function servePdfBytes(bytes: Uint8Array, options: { range?: string; download: boolean; code: string }) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Content-Type": "application/pdf",
  });
  if (options.download) {
    const filename = options.code.replace(/[^A-Za-z0-9_-]/g, "_");
    headers.set("Content-Disposition", `attachment; filename="${filename}.pdf"`);
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(options.range ?? "");
  if (match && (match[1] || match[2])) {
    const start = match[1] ? Number(match[1]) : Math.max(0, bytes.byteLength - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(bytes.byteLength - 1, Number(match[2])) : bytes.byteLength - 1;
    if (start >= bytes.byteLength || start > end) {
      headers.set("Content-Range", `bytes */${bytes.byteLength}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${bytes.byteLength}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(bytes.slice(start, end + 1), { status: 206, headers });
  }
  headers.set("Content-Length", String(bytes.byteLength));
  return new Response(bytes, { status: 200, headers });
}

export function requirePdfBytes(resourceId: string) {
  const bytes = localMediaBytes(resourceId);
  if (!bytes) throw new AppError("MEDIA_UNAVAILABLE", "PDF bytes are not available for delivery", 503);
  return bytes;
}
