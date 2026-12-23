import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const publicNames = ["VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY"];
const privateNames = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
const privateToken = /sb_secret_[A-Za-z0-9_-]{20,}/;
function includesServiceRoleKey(text) {
  if (privateToken.test(text)) return true;
  for (const [, payload] of text.matchAll(/eyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)) {
    try {
      if (JSON.parse(Buffer.from(payload, "base64url").toString()).role === "service_role") return true;
    } catch {
      // Ignore strings that are not JWT payloads.
    }
  }
  return false;
}
if (process.argv.includes("--environment")) {
  const required = [...publicNames, ...privateNames];
  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    console.error("Missing environment names:", missing.join(", "));
    process.exit(1);
  }
  const serverUrl = new URL(process.env.SUPABASE_URL);
  const browserUrl = new URL(process.env.VITE_SUPABASE_URL);
  if (serverUrl.protocol !== "https:" || serverUrl.origin !== browserUrl.origin ||
      includesServiceRoleKey(process.env.VITE_SUPABASE_ANON_KEY) ||
      process.env.VITE_SUPABASE_ANON_KEY === process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_ANON_KEY === process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("Expected one HTTPS Supabase origin with separate public and server credentials.");
    process.exit(1);
  }
  console.log("Required release environment is present and matches the Supabase origin.");
} else {
  const root = new URL("../../web-vite/dist/", import.meta.url);
  const privateMarkers = /google_drive_file_id|private_storage_reference|SUPABASE_SERVICE_ROLE_KEY|GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY|GOOGLE_DRIVE_ACCESS_TOKEN|MEDIA_CAPABILITY_SECRET|BEGIN PRIVATE KEY|admin@neverlost\.local|nl_local_test/i;
  const forbidden = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(?:[cm]?js|json|html|map|webmanifest)$/i.test(entry.name))
    .filter((entry) => {
      const body = readFileSync(join(entry.parentPath, entry.name), "utf8");
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      return privateMarkers.test(body) || includesServiceRoleKey(body) || (serviceKey && body.includes(serviceKey));
    });
  if (forbidden.length) {
    console.error("Private markers detected in:", forbidden.map((entry) => entry.name).join(", "));
    process.exit(1);
  }
  console.log("Production browser bundle passed the private-marker scan.");
}

