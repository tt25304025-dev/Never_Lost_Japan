/**
 * Idempotent catalogue import into Supabase Postgres via service role.
 * Defaults all real resources to non-publishable.
 * Never writes private storage refs into public tables.
 *
 * Usage:
 *   SUPABASE_DB_URL=postgres://... node scripts/import-catalogue.mjs
 * Or dry-run (default):
 *   node scripts/import-catalogue.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../../..");
const cataloguePath = path.join(
  root,
  "NeverLost_Recovery/LV02D_UNIFIED_RESOURCE_CATALOGUE/unified_resource_catalogue.private.json",
);

function nfkcTerms(parts) {
  const out = new Set();
  for (const p of parts) {
    if (!p) continue;
    const n = String(p).normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
    const c = n.replace(/\s+/g, "");
    if (n) out.add(n);
    if (c) out.add(c);
  }
  return [...out];
}

const dryRun = !process.env.SUPABASE_DB_URL;
const data = JSON.parse(fs.readFileSync(cataloguePath, "utf8"));
if (!Array.isArray(data) || data.length !== 2664) {
  throw new Error(`Expected 2664 resources, got ${data?.length}`);
}

const rows = data.map((r) => ({
  resource_id: r.resource_id,
  public_resource_code: r.public_resource_code,
  resource_type: r.resource_type,
  japanese_title: r.japanese_title,
  english_title: r.english_title,
  search_aliases: r.search_aliases || [],
  jlpt_level: r.jlpt_level,
  jlpt_levels: r.jlpt_levels || [],
  category: r.category,
  subcategory: r.subcategory,
  course: r.course,
  section: r.section,
  teaching_order: r.teaching_order,
  title_confidence: r.title_confidence,
  review_status: r.review_status,
  distribution_rights_status: r.distribution_rights_status,
  publication_eligible: false,
  is_published: false,
  storage_provider: r.storage_provider,
  private_storage_reference: r.private_storage_reference,
  source_metadata: r.source_metadata,
  normalized_terms: nfkcTerms([
    r.japanese_title,
    r.english_title,
    r.public_resource_code,
    r.jlpt_level,
    r.category,
    r.subcategory,
    r.course?.slug,
    r.course?.title,
    r.source_metadata?.source_lesson_id != null
      ? String(r.source_metadata.source_lesson_id)
      : null,
    ...(r.search_aliases || []),
  ]),
}));

const codes = new Set(rows.map((r) => r.public_resource_code));
if (codes.size !== rows.length) throw new Error("Duplicate resource codes");

const summary = {
  dryRun,
  total: rows.length,
  videos: rows.filter((r) => r.resource_type === "video").length,
  pdfs: rows.filter((r) => r.resource_type === "pdf").length,
  pendingReview: rows.filter((r) => r.review_status === "pending_review").length,
  allPublicationEligibleFalse: rows.every((r) => r.publication_eligible === false),
  allUnpublished: rows.every((r) => r.is_published === false),
};

if (dryRun) {
  const out = path.join(__dirname, "../fixtures/import_preview_summary.json");
  fs.writeFileSync(out, JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ ...summary, note: "Dry-run only. Set SUPABASE_DB_URL to apply." }, null, 2));
  process.exit(0);
}

// Live import uses postgres.js if available; otherwise instruct owner.
let postgres;
try {
  postgres = (await import("postgres")).default;
} catch {
  console.error("Install postgres package for live import: npm i postgres");
  process.exit(1);
}

const sql = postgres(process.env.SUPABASE_DB_URL, { max: 1 });
try {
  for (const r of rows) {
    await sql`
      INSERT INTO resource_catalogue_private.resources (
        resource_id, public_resource_code, resource_type, japanese_title, english_title,
        search_aliases, jlpt_level, jlpt_levels, category, subcategory, course, section,
        teaching_order, title_confidence, review_status, distribution_rights_status,
        publication_eligible, is_published, storage_provider
      ) VALUES (
        ${r.resource_id}::uuid, ${r.public_resource_code}, ${r.resource_type}, ${r.japanese_title},
        ${r.english_title}, ${r.search_aliases}, ${r.jlpt_level}, ${r.jlpt_levels}, ${r.category},
        ${r.subcategory}, ${sql.json(r.course)}, ${sql.json(r.section)}, ${sql.json(r.teaching_order)},
        ${r.title_confidence}, ${r.review_status}, ${r.distribution_rights_status},
        false, false, ${r.storage_provider}
      )
      ON CONFLICT (resource_id) DO UPDATE SET
        japanese_title = EXCLUDED.japanese_title,
        english_title = EXCLUDED.english_title,
        search_aliases = EXCLUDED.search_aliases,
        review_status = EXCLUDED.review_status,
        title_confidence = EXCLUDED.title_confidence,
        teaching_order = EXCLUDED.teaching_order
        -- never flip publication flags on conflict
    `;
    await sql`
      INSERT INTO resource_catalogue_private.resource_sources (
        resource_id, private_storage_reference, source_metadata
      ) VALUES (
        ${r.resource_id}::uuid, ${sql.json(r.private_storage_reference)}, ${sql.json(r.source_metadata)}
      )
      ON CONFLICT (resource_id) DO UPDATE SET
        private_storage_reference = EXCLUDED.private_storage_reference,
        source_metadata = EXCLUDED.source_metadata
    `;
    await sql`
      INSERT INTO resource_catalogue_private.search_index (resource_id, normalized_terms)
      VALUES (${r.resource_id}::uuid, ${r.normalized_terms})
      ON CONFLICT (resource_id) DO UPDATE SET normalized_terms = EXCLUDED.normalized_terms
    `;
  }
  console.log(JSON.stringify({ ...summary, applied: true }, null, 2));
} finally {
  await sql.end();
}
