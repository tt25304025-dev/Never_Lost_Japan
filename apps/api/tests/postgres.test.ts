import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const admin = "00000000-0000-4000-8000-000000000001";
const student = "00000000-0000-4000-8000-000000000002";
const approved = "00000000-0000-4000-8000-000000000004";
const resource = "00000000-0000-4000-8000-000000000003";
const day = "2026-12-10";
let db: PGlite;

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto, pg_trgm } });
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
  `);
  for (const file of ["001_init.sql", "002_backend_foundation.sql", "003_frontend_queries.sql", "004_download_permission.sql", "005_private_storage_lookup.sql"]) {
    await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8").replace(/^\uFEFF/, ""));
  }
  await db.query("INSERT INTO auth.users VALUES ($1), ($2), ($3)", [admin, student, approved]);
  await db.query(`INSERT INTO public.profiles (id,email,full_name,role,status)
    VALUES ($1,'admin@example.org','Admin','admin','administrator'),
      ($2,'approved@example.org','Approved','student','approved')`, [admin, approved]);
});

afterAll(async () => db?.close());

describe("PostgreSQL foundation", () => {
  it("persists approval, ban and unban, and audits mutations", async () => {
    const signIn = () => db.query<{ status: string }>(
      "SELECT status FROM public.nl_profile($1,'student@example.org','Student','google-student',$2)",
      [student, day],
    );
    const change = (actor: string, op: string, target: string, details: object) => db.query(
      "SELECT public.nl_admin_change($1,$2,$3,$4)", [actor, op, target, JSON.stringify(details)],
    );
    await db.exec("SET ROLE service_role");
    try {
      expect((await signIn()).rows[0].status).toBe("pending_eligibility");
      await expect(change(student, "user.status", admin, { status: "banned" })).rejects.toMatchObject({ code: "PT403" });
      await change(admin, "eligible_account.upsert", "student@example.org", { note: "Approved cohort" });
      expect((await signIn()).rows[0].status).toBe("approved");
      expect((await signIn()).rows[0].status).toBe("approved");
      await change(admin, "user.status", student, { status: "banned" });
      expect((await signIn()).rows[0].status).toBe("banned");
      await expect(db.query("SELECT public.nl_record_media($1,'TEST-VIDEO','watch',true,'google_drive',$2)",
        [student, day])).rejects.toMatchObject({ code: "PT403" });
      await change(admin, "user.status", student, { status: "approved" });
      expect((await signIn()).rows[0].status).toBe("approved");
      const { rows } = await db.query<{ stats: { dailyActiveUsers: number; approvedUsers: number; pendingUsers: number; bannedUsers: number } }>(
        "SELECT public.nl_statistics($1) stats", [day],
      );
      expect(rows[0].stats).toMatchObject({ dailyActiveUsers: 1, approvedUsers: 3, pendingUsers: 0, bannedUsers: 0 });
      const audit = await db.query<{ total: number }>("SELECT (public.nl_audit(0, 20)->>'total')::int total");
      expect(audit.rows[0].total).toBe(4);
    } finally {
      await db.exec("RESET ROLE");
    }
  });

  it("enforces RLS and protects private metadata", async () => {
    await db.exec(`SET ROLE authenticated; SET request.jwt.claim.sub TO '${approved}'`);
    try {
      const { rows } = await db.query("SELECT id, role FROM public.profiles");
      expect(rows).toEqual([{ id: approved, role: "student" }]);
      await expect(db.query("UPDATE public.profiles SET role='admin'")).rejects.toMatchObject({ code: "42501" });
      await expect(db.query("SELECT * FROM resource_catalogue_private.resource_sources")).rejects.toMatchObject({ code: "42501" });
      await expect(db.query("SELECT public.nl_catalogue(false)")).rejects.toMatchObject({ code: "42501" });
      await expect(db.query("SELECT public.nl_private_storage('00000000-0000-4000-8000-000000000003')")).rejects.toMatchObject({ code: "42501" });
    } finally {
      await db.exec("RESET ROLE; RESET request.jwt.claim.sub");
    }
  });

  it("filters catalogue results, protects sources and records only authorized video opens", async () => {
    await db.query(`INSERT INTO resource_catalogue_private.resources
      (resource_id,public_resource_code,resource_type,japanese_title,english_title,jlpt_level,
       category,subcategory,title_confidence,review_status,storage_provider)
      VALUES ($1,'TEST-VIDEO','video','読解','Reading','N2','reading','comprehension','high','reviewed','google_drive')`, [resource]);
    await db.query(`INSERT INTO resource_catalogue_private.resource_sources VALUES
      ($1,'{"file_id":"private-marker"}','{"open_error":"private-marker","repair_on_open":true}')`, [resource]);
    await db.query(`INSERT INTO resource_catalogue_private.search_index VALUES
      ($1,ARRAY['読解','reading'], '読解' || chr(10) || 'reading')`, [resource]);
    await db.exec("SET ROLE service_role");
    try {
      const search = (q: string, publicOnly: boolean) => db.query<{ result: { total: number; items: unknown[] } }>(
        "SELECT public.nl_catalogue($1,'video','N2','reading',NULL,ARRAY[$2]) result", [publicOnly, q],
      ).then(({ rows }) => rows[0].result);
      expect((await search("reading", true)).total).toBe(0);
      const match = await search("読", false);
      expect(match.total).toBe(1);
      expect(match.items[0]).toMatchObject({ resource_id: resource, source_lesson: { repair_on_open: true, has_open_error: true } });
      expect(JSON.stringify(match)).not.toContain("private-marker");
      const stored = await db.query<{ ref: { file_id: string } }>(
        "SELECT public.nl_private_storage($1) ref", [resource],
      );
      expect(stored.rows[0].ref.file_id).toBe("private-marker");
      expect((await search("%", false)).total).toBe(0);
      const record = (granted: boolean) => db.query(
        "SELECT public.nl_record_media($1,'TEST-VIDEO','watch',$2,'google_drive',$3)", [approved, granted, day],
      );
      await record(false);
      await expect(record(true)).rejects.toMatchObject({ code: "PT403" });
      await db.exec("RESET ROLE");
      await db.exec(`UPDATE resource_catalogue_private.resources SET distribution_rights_status='verified_approved',
        publication_eligible=true,is_published=true WHERE public_resource_code='TEST-VIDEO'`);
      await db.exec("SET ROLE service_role");
      expect((await search("reading", true)).total).toBe(1);
      const recordDownload = () => db.query(
        "SELECT public.nl_record_media($1,'TEST-VIDEO','download',true,'google_drive',$2)", [approved, day],
      );
      await expect(recordDownload()).rejects.toMatchObject({ code: "PT403" });
      await db.exec("RESET ROLE");
      await db.exec("UPDATE resource_catalogue_private.resources SET download_allowed=true WHERE public_resource_code='TEST-VIDEO'");
      await db.exec("SET ROLE service_role");
      await expect(recordDownload()).resolves.toBeDefined();
      expect((await search("reading", true)).items[0]).toMatchObject({ download_allowed: true });
      await record(true);
      const { rows: [filter] } = await db.query<{ filtered: { total: number }; facets: object }>(
        "SELECT public.nl_catalogue_subcategory(subcategory_filter => 'comprehension') filtered, public.nl_resource_filters('video') facets",
      );
      expect(filter.filtered.total).toBe(1);
      expect(filter.facets).toMatchObject({ categories: [{ category: "reading", subcategory: "comprehension" }] });
      const { rows } = await db.query<{ stats: { authorizedVideoOpensToday: number } }>(
        "SELECT public.nl_statistics($1) stats", [day],
      );
      expect(rows[0].stats.authorizedVideoOpensToday).toBe(1);
    } finally {
      await db.exec("RESET ROLE");
    }
  });
});
