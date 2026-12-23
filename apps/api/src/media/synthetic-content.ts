
import { syntheticVideo } from "./synthetic-video";
import { syntheticWatchVideo } from "./synthetic-watch-video";
import type { MediaOperation } from "../types";

function demoPdf() {
  const page = (stream: number) =>
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 480 640] /Resources << /Font << /F1 5 0 R >> >> /Contents ${stream} 0 R >>`;
  function content(heading: string, caption: string) {
    const commands = `0.06 0.06 0.06 rg 0 0 480 640 re f
0.83 0.71 0.43 rg BT /F1 24 Tf 40 550 Td (${heading}) Tj ET
1 1 1 rg BT /F1 15 Tf 40 505 Td (${caption}) Tj ET`;
    return `<< /Length ${commands.length} >>\nstream\n${commands}\nendstream`;
  }
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
    page(6),
    page(7),
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    content("Never Lost Japan", "Synthetic PDF reader fixture. Page 1."),
    content("Practice worksheet", "Synthetic PDF reader fixture. Page 2."),
  ];
  let encoded = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, data] of objects.entries()) {
    offsets.push(encoded.length);
    encoded += `${index + 1} 0 obj\n${data}\nendobj\n`;
  }
  const xref = encoded.length;
  encoded += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  encoded += offsets.slice(1).map((offset) => String(offset).padStart(10, "0") + " 00000 n \n").join("");
  encoded += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return encoded;
}

export function syntheticContent(type: "video" | "pdf", operation: MediaOperation, code: string, range?: string) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Type": operation === "watch" ? "video/mp4" : type === "video" ? "video/webm" : "application/pdf",
    "X-Content-Type-Options": "nosniff",
  });
  if (operation === "download") {
    const filename = code.replace(/[^A-Za-z0-9_-]/g, "_");
    headers.set("Content-Disposition", `attachment; filename="${filename}.${type === "video" ? "webm" : "pdf"}"`);
  }
  const bytes = type === "pdf"
    ? new TextEncoder().encode(demoPdf())
    : Uint8Array.from(atob(operation === "watch" ? syntheticWatchVideo : syntheticVideo),
      (character) => character.charCodeAt(0));
  if (operation === "watch") {
    headers.set("Accept-Ranges", "bytes");
    const match = /^bytes=(\d*)-(\d*)$/.exec(range ?? "");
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
  }
  headers.set("Content-Length", String(bytes.byteLength));
  return new Response(bytes, { headers });
}
