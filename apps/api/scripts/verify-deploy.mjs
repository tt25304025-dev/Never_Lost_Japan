const supplied = process.argv[2];
const base = supplied ? new URL(supplied) : null;
if (!base || base.protocol !== "https:" || base.href !== base.origin + "/") {
  throw new Error("Supply the confirmed production HTTPS origin.");
}

const checks = [
  ["/", 200, (response) => response.headers.get("content-type")?.includes("text/html")],
  ["/japanese/nihongo-mori/jlpt-n3", 200, (response) => response.headers.get("content-type")?.includes("text/html")],
  ["/login", 200, (response) => response.headers.get("content-type")?.includes("text/html")],
  ["/api/v1/health", 200, (_, body) => body?.ok && body.environment === "production" && body.authMode === "supabase"],
  ["/api/v1/search?q=Shinkanzen%20Master", 200, (_, body) => Array.isArray(body?.items)],
  ["/api/v1/pdfs?pageSize=5", 200, (_, body) => Array.isArray(body?.items)],
  ["/api/v1/me", 401],
  ["/api/v1/admin/statistics", 401],
  ["/api/v1/resources/MOCK-VID-001/download", 401],
];
const privateMarkers = /private_storage_reference|google_drive_file_id|SUPABASE_SERVICE_ROLE_KEY|sb_secret_/i;
let failed = false;
for (const [path, status, validate] of checks) {
  try {
    const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(12000), redirect: "error" });
    const raw = await response.text();
    const body = response.headers.get("content-type")?.includes("application/json") ? JSON.parse(raw) : null;
    const pass = response.status === status && !privateMarkers.test(raw) && (!validate || validate(response, body));
    failed ||= !pass;
    console.log(pass ? "PASS" : "FAIL", path, response.status);
  } catch {
    failed = true;
    console.error("FAIL", path, "request failed");
  }
}
if (failed) process.exitCode = 1;
