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
  for (const file of [
    "001_init.sql",
    "002_backend_foundation.sql",
    "003_frontend_queries.sql",
    "004_download_permission.sql",
    "005_private_storage_lookup.sql",
    "006_pdf_media_recording.sql",
    "007_nic_registration.sql",
    "008_admin_preview_and_bulk_publish.sql",
    "009_catalogue_filters_and_indexes.sql",
    "010_learner_experience.sql",
  ]) {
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

  it("enforces atomic NIC registration, duplicate fingerprint prevention, and admin review in Postgres", async () => {
    const pending1 = "00000000-0000-4000-8000-000000000006";
    const pending2 = "00000000-0000-4000-8000-000000000005";
    await db.query("INSERT INTO auth.users VALUES ($1), ($2)", [pending1, pending2]);
    await db.query(
      `INSERT INTO public.profiles (id,email,full_name,role,status) VALUES
        ($1,'pending1@example.org','Pending 1','student','pending_eligibility'),
        ($2,'pending2@example.org','Pending 2','student','pending_eligibility')`,
      [pending1, pending2],
    );
    await db.exec("SET ROLE service_role");
    try {
      const fp = "a".repeat(64);
      const r1 = await db.query<{ res: { alreadyApproved: boolean; profile: { status: string }; registration: { validation_status: string; nic_fingerprint?: string } } }>(
        "SELECT public.nl_register_nic($1,$2,'159V','old_9',true,'valid',$3,true) res",
        [pending1, fp, "2026-12-23T00:00:00Z"],
      );
      expect(r1.rows[0].res.profile.status).toBe("approved");
      expect(r1.rows[0].res.registration.nic_fingerprint).toBeUndefined();

      // Duplicate fingerprint for another user enters pending_review with duplicate_nic
      const r2 = await db.query<{ res: { profile: { status: string }; registration: { validation_status: string; validation_reason: string } } }>(
        "SELECT public.nl_register_nic($1,$2,'0159','new_12',true,'valid',$3,true) res",
        [pending2, fp, "2026-12-23T00:00:00Z"],
      );
      expect(r2.rows[0].res.profile.status).toBe("pending_eligibility");
      expect(r2.rows[0].res.registration.validation_status).toBe("pending_review");
      expect(r2.rows[0].res.registration.validation_reason).toBe("duplicate_nic");

      // Admin cannot approve duplicate_nic
      await expect(
        db.query("SELECT public.nl_admin_review_registration($1,$2,'approve',NULL)", [admin, pending2]),
      ).rejects.toMatchObject({ code: "PT400" });

      // Admin can reject duplicate_nic
      const rej = await db.query<{ res: { registration: { validation_status: string } } }>(
        "SELECT public.nl_admin_review_registration($1,$2,'reject','Duplicate') res",
        [admin, pending2],
      );
      expect(rej.rows[0].res.registration.validation_status).toBe("rejected");
    } finally {
      await db.exec("RESET ROLE");
    }
  });

  it("enforces RLS and executes all 010 learner experience RPCs in PostgreSQL", async () => {
    await db.exec(`SET ROLE authenticated; SET request.jwt.claim.sub TO '${approved}'`);
    try {
      await expect(db.query("SELECT * FROM public.learner_resource_state")).rejects.toMatchObject({ code: "42501" });
      await expect(db.query("SELECT * FROM public.technical_bug_reports")).rejects.toMatchObject({ code: "42501" });
      await expect(db.query("SELECT * FROM public.resource_submissions")).rejects.toMatchObject({ code: "42501" });
      await expect(db.query("SELECT public.nl_get_learner_progress($1, false)", [approved])).rejects.toMatchObject({ code: "42501" });
    } finally {
      await db.exec("RESET ROLE; RESET request.jwt.claim.sub");
    }

    await db.exec("SET ROLE service_role");
    try {
      // State upsert + stale write protection + continue learning + bookmarks + progress
      const s1 = await db.query<{ st: { isBookmarked: boolean; isCompleted: boolean; resumePositionSeconds: number } }>(
        "SELECT public.nl_upsert_learner_state($1,$2,'TEST-VIDEO','video',false,true,45,300,NULL,NULL,true,NULL) st",
        [approved, resource],
      );
      expect(s1.rows[0].st).toMatchObject({ isBookmarked: true, isCompleted: false, resumePositionSeconds: 45 });

      // Stale clientUpdatedAt should not overwrite newer state
      const stale = await db.query<{ st: { resumePositionSeconds: number } }>(
        "SELECT public.nl_upsert_learner_state($1,$2,'TEST-VIDEO','video',NULL,NULL,5,NULL,NULL,NULL,false,'2020-01-01T00:00:00Z'::timestamptz) st",
        [approved, resource],
      );
      expect(stale.rows[0].st.resumePositionSeconds).toBe(45);

      const cont = await db.query<{ items: unknown[] }>("SELECT public.nl_list_continue_learning($1,false,3) items", [approved]);
      expect(cont.rows[0].items).toHaveLength(1);

      const prog = await db.query<{ p: { totalCompleted: number } }>("SELECT public.nl_get_learner_progress($1,false) p", [approved]);
      expect(prog.rows[0].p.totalCompleted).toBe(0);

      // Comments with Japanese & Sinhala Unicode
      const c1 = await db.query<{ c: { id: string; authorName: string } }>(
        "SELECT public.nl_create_resource_comment($1,$2,'TEST-VIDEO','とても分かりやすいです ස්තූතියි',NULL) c",
        [approved, resource],
      );
      expect(c1.rows[0].c.authorName).toBe("Approved");
      await expect(
        db.query("SELECT public.nl_create_resource_comment($1,'other-res','OTHER','bad',$2)", [approved, c1.rows[0].c.id]),
      ).rejects.toMatchObject({ code: "PT400" });

      const thread = await db.query<{ t: { total: number; items: Array<{ body: string }> } }>(
        "SELECT public.nl_list_resource_comments($1,0,20) t",
        [resource],
      );
      expect(thread.rows[0].t.total).toBe(1);
      expect(thread.rows[0].t.items[0].body).toContain("ස්තූතියි");

      // Bug report lifecycle
      const rep = await db.query<{ r: { id: string; status: string } }>(
        "SELECT public.nl_create_bug_report($1,$2,'TEST-VIDEO','buffering','Stalls at 45s',45,NULL) r",
        [approved, resource],
      );
      expect(rep.rows[0].r.status).toBe("open");
      const repUp = await db.query<{ r: { status: string } }>(
        "SELECT public.nl_update_admin_bug_report($1,$2,'resolved','Fixed bitrate') r",
        [admin, rep.rows[0].r.id],
      );
      expect(repUp.rows[0].r.status).toBe("resolved");

      // Submissions: uploadStatus separated from review status
      const sub = await db.query<{ s: { id: string; uploadStatus: string; status: string } }>(
        "SELECT public.nl_create_submission($1,'pdf','N5 Notes','N5',NULL,NULL,NULL,'Original',true,'n5.pdf','application/pdf',2048,'pending_upload',NULL,NULL) s",
        [approved],
      );
      expect(sub.rows[0].s.uploadStatus).toBe("pending_upload");

      // Cannot approve before upload completes
      await expect(
        db.query("SELECT public.nl_review_admin_submission($1,$2,'approve',NULL)", [admin, sub.rows[0].s.id]),
      ).rejects.toMatchObject({ code: "PT400" });

      // Complete upload, then approve (stays approved, not published)
      await db.query(
        "SELECT public.nl_complete_submission_upload($1,$2,'uploaded','local_test_storage','submissions/n5.pdf',2048)",
        [approved, sub.rows[0].s.id],
      );
      const rev = await db.query<{ s: { status: string; uploadStatus: string } }>(
        "SELECT public.nl_review_admin_submission($1,$2,'approve','Looks good') s",
        [admin, sub.rows[0].s.id],
      );
      expect(rev.rows[0].s).toMatchObject({ status: "approved", uploadStatus: "uploaded" });
    } finally {
      await db.exec("RESET ROLE");
    }
  });
});
