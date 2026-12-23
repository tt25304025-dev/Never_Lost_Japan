/**
 * Idempotent catalogue import into Supabase Postgres using a database connection.
 * Defaults all real resources to non-publishable.
 * Never writes private storage refs into public tables.
 *
 * Usage:
 *   SUPABASE_DB_URL=postgres://... node scripts/import-catalogue.mjs
 * Or dry-run (default):
 *   node scripts/import-catalogue.mjs
 */
import fs from "node:fs";
import postgres from "postgres";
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

export function loadCatalogue() {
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

  const ids = new Set(rows.map((r) => r.resource_id));
  if (ids.size !== rows.length) throw new Error("Duplicate resource UUIDs");
  const codes = new Set(rows.map((r) => r.public_resource_code));
  if (codes.size !== rows.length) throw new Error("Duplicate resource codes");

  const summary = {
    total: rows.length,
    videos: rows.filter((r) => r.resource_type === "video").length,
    pdfs: rows.filter((r) => r.resource_type === "pdf").length,
    pendingReview: rows.filter((r) => r.review_status === "pending_review").length,
    allPublicationEligibleFalse: rows.every((r) => r.publication_eligible === false),
    allUnpublished: rows.every((r) => r.is_published === false),
  };

  return { rows, summary };
}

export async function importCatalogue(transaction, rows) {
  await transaction(async (query) => {
    await query(`CREATE TEMP TABLE catalogue_import ON COMMIT DROP AS
      SELECT * FROM jsonb_to_recordset($1::jsonb) AS i(
        resource_id uuid, public_resource_code text, resource_type text, japanese_title text,
        english_title text, search_aliases text[], jlpt_level text, jlpt_levels text[], category text,
        subcategory text, course jsonb, section jsonb, teaching_order jsonb, title_confidence text,
        review_status text, distribution_rights_status text, storage_provider text,
        private_storage_reference jsonb, source_metadata jsonb, normalized_terms text[]
      )`, [JSON.stringify(rows)]);

    // Import is additive. Existing reviewed metadata, rights decisions, and storage are authoritative.
    await query(`INSERT INTO resource_catalogue_private.resources (
        resource_id, public_resource_code, resource_type, japanese_title, english_title,
        search_aliases, jlpt_level, jlpt_levels, category, subcategory, course, section,
        teaching_order, title_confidence, review_status, distribution_rights_status,
        publication_eligible, is_published, storage_provider
      )
      SELECT resource_id, public_resource_code, resource_type, japanese_title, english_title,
        search_aliases, jlpt_level, jlpt_levels, category, subcategory, course, section,
        teaching_order, title_confidence, review_status, distribution_rights_status,
        false, false, storage_provider
      FROM catalogue_import ORDER BY resource_id ON CONFLICT (resource_id) DO NOTHING`);

    const [mismatch] = await query(`SELECT EXISTS (
      SELECT FROM catalogue_import i JOIN resource_catalogue_private.resources r USING (resource_id)
      WHERE (r.public_resource_code, r.resource_type) <> (i.public_resource_code, i.resource_type)
    ) AS found`);
    if (mismatch.found) throw new Error("Catalogue contains an existing UUID with a different code or type");

    await query(`INSERT INTO resource_catalogue_private.resource_sources (
      resource_id, private_storage_reference, source_metadata
    ) SELECT resource_id, coalesce(private_storage_reference, '{}'::jsonb),
      coalesce(source_metadata, '{}'::jsonb) FROM catalogue_import ORDER BY resource_id
    ON CONFLICT (resource_id) DO NOTHING`);

    await query(`INSERT INTO resource_catalogue_private.search_index (resource_id, normalized_terms, search_text)
      SELECT resource_id, normalized_terms, array_to_string(normalized_terms, chr(10))
      FROM catalogue_import ORDER BY resource_id ON CONFLICT (resource_id) DO NOTHING`);
  });
}

async function main() {
  const dryRun = !process.env.SUPABASE_DB_URL;
  const { rows, summary } = loadCatalogue();
  if (dryRun) {
    console.log(JSON.stringify({ dryRun, ...summary, note: "Dry-run only. Set SUPABASE_DB_URL to apply." }, null, 2));
    return;
  }
  const sql = postgres(process.env.SUPABASE_DB_URL, { max: 1, connect_timeout: 10, onnotice() {} });
  try {
    await importCatalogue((run) => sql.begin((tx) => run((statement, args = []) => tx.unsafe(statement, args))), rows);
    console.log(JSON.stringify({ dryRun, ...summary, applied: true }, null, 2));
  } catch (error) {
    console.error("Catalogue import rolled back. Error code:", error.code ?? "CATALOGUE_VALIDATION");
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
