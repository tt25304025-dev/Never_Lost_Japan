import { readFileSync, readdirSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { importCatalogue, loadCatalogue } from "./import-catalogue.mjs";

const db = new PGlite({ extensions: { pgcrypto, pg_trgm } });
function requireCheck(condition, message) {
  if (!condition) throw new Error(message);
}

try {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE TABLE auth.identities(user_id uuid REFERENCES auth.users, provider text, provider_id text, identity_data jsonb);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
  `);
  const migrations = new URL("../migrations/", import.meta.url);
  const files = readdirSync(migrations).filter((name) => /^\d+_.+\.sql$/.test(name)).sort();
  for (const file of files) await db.exec(readFileSync(new URL(file, migrations), "utf8"));

  const { rows, summary } = loadCatalogue();
  const importRows = () => importCatalogue(
    (run) => db.transaction((tx) => run(async (statement, args) => (await tx.query(statement, args)).rows)),
    rows,
  );
  await importRows();
  const inventory = async () => (await db.query(`
    SELECT r.resource_id, r.public_resource_code, r.resource_type, r.teaching_order, r.title_confidence,
      r.review_status, r.distribution_rights_status, r.publication_eligible, r.is_published, r.download_allowed,
      s.source_metadata, i.normalized_terms
    FROM resource_catalogue_private.resources r
    JOIN resource_catalogue_private.resource_sources s USING (resource_id)
    JOIN resource_catalogue_private.search_index i USING (resource_id) ORDER BY resource_id
  `)).rows;
  const stored = await inventory();
  requireCheck(stored.length === 2664 && summary.videos === 1937 && summary.pdfs === 727 &&
    summary.pendingReview === 7, "Unexpected inventory counts");
  const expected = new Map(rows.map((row) => [row.resource_id, row]));
  for (const row of stored) {
    const { source_metadata, download_allowed, ...other } = row;
    const original = expected.get(row.resource_id);
    requireCheck(original && Object.keys(other).every((key) => isDeepStrictEqual(other[key], original[key])) &&
      isDeepStrictEqual(source_metadata, original.source_metadata ?? {}) && !download_allowed,
    "Catalogue identity, metadata, flags, or permissions differ from the source");
  }

  // A manual review always takes precedence on rerun.
  await db.query("UPDATE resource_catalogue_private.resources SET title_confidence='local-review' WHERE resource_id=$1",
    [stored[0].resource_id]);
  stored[0].title_confidence = "local-review";
  await importRows();
  requireCheck(isDeepStrictEqual(await inventory(), stored), "Reimport modified reviewed data or catalogue membership");

  const dbSearch = async (term, offset = 0) => (await db.query(
    "SELECT public.nl_catalogue_subcategory(visible_only => false, terms => $1::text[], page_offset => $2, page_limit => 10) result",
    [Array.from(new Set([term, term.replace(/\s+/g, "")])), offset],
  )).rows[0].result;
  const timings = [];
  for (const query of ["shinkanzen master", "新完全マスター", "n1", "n2", "n3"]) {
    const start = performance.now();
    const result = await dbSearch(query);
    const duration = Math.round((performance.now() - start) * 10) / 10;
    if (result.total > 10) {
      const second = await dbSearch(query, 10);
      requireCheck(second.total === result.total && second.items.every((item) =>
        !result.items.some((first) => first.public_resource_code === item.public_resource_code)), "Search pages overlap");
    }
    timings.push({ query, matches: result.total, durationMs: duration });
  }
  const visible = (await db.query("SELECT public.nl_catalogue_subcategory(visible_only => true) result")).rows[0].result;
  requireCheck(visible.total === 0, "Search included unpublished resources");

  const admin = "00000000-0000-4000-8000-000000000101";
  await db.query("INSERT INTO auth.users VALUES ($1)", [admin]);
  await db.query("SELECT public.nl_profile($1,'bootstrap@example.test','Bootstrap','test-google',CURRENT_DATE)", [admin]);
  await db.query(`
    INSERT INTO auth.identities VALUES ($1, 'google', 'test-google',
      '{"email":"bootstrap@example.test","email_verified":false}')
  `, [admin]);
  const bootstrap = readFileSync(new URL("../../../scripts/bootstrap-admin.sql", import.meta.url), "utf8")
    .replace(":'admin_uuid'", "'" + admin + "'");
  try {
    await db.exec(bootstrap);
    throw new Error("Administrator bootstrap accepted an unverified identity");
  } catch (error) {
    await db.exec("ROLLBACK");
    if (error.code !== "P0001") throw error;
  }
  await db.exec("UPDATE auth.identities SET identity_data = jsonb_set(identity_data, '{email_verified}', 'true')");
  await db.exec(bootstrap);
  await db.exec(bootstrap);

  const archive = await db.dumpDataDir("gzip");
  const restored = new PGlite({ loadDataDir: archive, extensions: { pgcrypto, pg_trgm } });
  try {
    const { rows: [result] } = await restored.query(`
      SELECT (SELECT count(*)::int FROM resource_catalogue_private.resources) AS total,
        (SELECT status FROM public.profiles WHERE id = $1) AS status,
        (SELECT count(*)::int FROM public.admin_audit_events
          WHERE action='admin.bootstrap' AND resource=$1::text) AS bootstrap_events
    `, [admin]);
    requireCheck(result.total === 2664 && result.status === "administrator" && result.bootstrap_events === 1,
      "Disposable restore or audited, idempotent administrator bootstrap check failed");
  } finally { await restored.close(); }
  console.log(JSON.stringify({ ...summary, migrations: files.length, idempotent: true,
    administratorBootstrapVerified: true, disposableSnapshotRestored: true, search: timings }, null, 2));
} finally { await db.close(); }
