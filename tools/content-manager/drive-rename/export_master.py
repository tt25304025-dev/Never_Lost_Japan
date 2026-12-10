from collections import Counter
from contextlib import closing
import sqlite3
from uuid import NAMESPACE_URL, uuid5
from catalogue import BACKUP, OUT, SNAP, catalogue, csv_file, digest, key, read, require, save
from execution import approved_plan, exclusive

def export():
    sha, plan = approved_plan(OUT, None, False)
    v = read(OUT / "verification.json")
    require((v["planSha256"], v["operation"], v["scope"], v["checked"], v["differences"]) ==
            (sha, "verify", "all", 1937, 0) and not v["details"], "Final Drive verification required")
    lessons, counts = catalogue()
    require(counts["sources"] == plan["sources"], "Source hashes changed")
    legacy = {key(r): r for r in read(SNAP / "reports/recovered_catalogue.json")["lessons"]}
    planned = {r["identity"]: r for r in plan["rows"]}
    backup = {r["identity"]: r for r in read(OUT / BACKUP)["records"]}
    with closing(sqlite3.connect((OUT / "execution.private.sqlite3").as_uri() + "?mode=ro", uri=True)) as db:
        require(db.execute("PRAGMA integrity_check").fetchone() == ("ok",), "Journal integrity failure")
        applied = {i for i, in db.execute(
            "SELECT s.identity FROM state s JOIN owners o USING(plan,identity) JOIN finished f ON f.batch=o.batch "
            "WHERE s.plan=? AND s.phase='applied'", (sha,))}
        require(db.execute("SELECT count(*) FROM state").fetchone() == (1935,) and len(applied) == 1935,
                "Unexpected journal state")
    held = {"N2/listening/1450", "N3/vocabulary/1705"}
    rows = []
    order_fields = ("course_order", "section_order", "lesson_order")
    for r in lessons:
        if not r["historicalId"]:
            continue
        i = r["identity"]
        p, b, old = planned[i], backup[i], legacy[key(r)]
        pending = i in held
        require((p["matchStatus"], i in applied) == (("blocked", False) if pending else ("safe", True)), i)
        require(r["historicalId"] == p["fileId"] == b["fileId"] == old["googleDriveFileId"]
                and p["originalFilename"] == b["originalFilename"] == r["historicalVideoFilename"]
                and p["originalParent"] == b["originalParent"]
                and p["proposedFilename"] == r["proposedFilename"] == b["proposedFilename"]
                and p["titleClassification"] == r["titleClassification"]
                and p["exactIdMatch"] and p["compositeMatch"], "Source mismatch for " + i)
        row = {
            "resource_id": str(uuid5(NAMESPACE_URL, "neverlost-japan:video:" + i)),
            "source_lesson_id": r["sourceLessonId"], "jlpt_level": r["level"],
            "course_slug": r["courseSlug"], "course_title": r["courseTitle"], "course_order": r["courseSortOrder"],
            "section_id": r["sectionId"], "section_title": r["sectionTitle"], "section_order": r["sectionSortOrder"],
            "lesson_order": r["lessonSortOrder"], "source_teaching_position": r["sourceTeachingPosition"],
            "source_order_corroborated": r["sourceTeachingOrderCorroborated"],
            "japanese_title": r["selectedDisplayTitleJa"], "english_title": old["englishTitle"] or None,
            "google_drive_file_id": p["fileId"], "drive_folder": p["expectedFolder"],
            "current_filename": p["originalFilename"] if pending else p["proposedFilename"],
            "original_filename": b["originalFilename"], "title_confidence": r["titleClassification"],
            "title_provenance": r["selectedTitleStatus"], "title_evidence": r["classificationBasis"],
            "verification_status": "pending_review" if pending else "renamed_verified",
        }
        require(row["japanese_title"] and all(row[k] is not None for k in (*order_fields, "section_id")), "Incomplete " + i)
        rows.append(row)
    position = lambda r: tuple(r[k] for k in ("jlpt_level", *order_fields))
    require(len(rows) == len(planned) == len(backup) == len({position(r) for r in rows}) == 1937, "Row/order mismatch")
    for field in ("resource_id", "google_drive_file_id"):
        require(len({r[field] for r in rows}) == len(rows), "Duplicate " + field)
    rows.sort(key=position)
    target = OUT / "LV02B10_MASTER_CATALOGUE"
    target.mkdir(exist_ok=True)
    save(target / "master_video_catalogue.json", rows)
    csv_file(target / "master_video_catalogue.csv", rows, list(rows[0]))
    english = sum(r["english_title"] is not None for r in rows)
    save(target / "catalogue_validation.json", dict(
        status="PASS", records=len(rows), renamed_verified=len(applied), pending_review=sorted(held),
        title_confidence_counts=dict(Counter(r["title_confidence"] for r in rows)),
        english_titles_available=english, source_order_corroborated=sum(r["source_order_corroborated"] for r in rows),
        drive_verified_at=v["observedAt"], drive_differences=0, plan_sha256=sha, backup_sha256=plan["backupSha256"],
        export_sha256={p.name: digest(p.read_bytes()) for p in target.glob("master_video_catalogue.*")}))
    save(target / "final_recovery_report.md", f"""# LV-02B.10 · Final video catalogue

## English

Validated 1,937 records against the approved plan, original-name backup, execution journal, and final Drive verification. The Drive check reported zero differences. The export records 1,935 verified renames and two pending title reviews: N2 listening 1450.mp4 and N3 vocabulary 1705.mp4. Their Japanese titles are proposals and their filenames remain numeric.

The catalogue preserves stored course, section, and lesson order, independently corroborated teaching positions where available, and the distinction between recovered, confirmed, and inferred titles. Existing English titles were available for {english} videos.

For future Supabase import, use the deterministic UUID resource_id as the primary key and a unique constraint on jlpt_level, course_slug, and source_lesson_id. JSON retains nulls. Treat empty CSV cells as null. Keep Drive IDs private. The original backup and journal remain available for rollback.

## සිංහල

අනුමත සැලැස්ම, මුල් නාම උපස්ථය, ක්‍රියාත්මක කිරීමේ සටහන් සහ අවසන් Drive පරීක්ෂාව සමඟ වීඩියෝ වාර්තා 1,937ක් ගැළපිණි. වෙනස්කම් හමු නොවීය. ගොනු 1,935ක නව නම් තහවුරු විය. N2 සවන්දීමේ 1450.mp4 සහ N3 වචන මාලාවේ 1705.mp4 සමාලෝචනය සඳහා රඳවා ඇත. එම ගොනුවල මුල් නම් එලෙසම පවතී.

පාඨමාලා, කොටස් සහ පාඩම්වල ගබඩා කළ අනුපිළිවෙළත් ජපන් නාමවල සාක්ෂි වර්ගත් සුරැකිණි. ඉංග්‍රීසි නාම තිබුණු වීඩියෝ ගණන {english}කි. අනාගත Supabase ආයාතය සඳහා resource_id ප්‍රාථමික යතුර ලෙස භාවිත කළ හැක. මුල් උපස්ථය සහ ක්‍රියාත්මක කිරීමේ සටහන් සුරැකී ඇත.
""".encode())
    print(f"PASS: {len(rows)} records, {len(applied)} verified renames, {len(held)} pending")

if __name__ == "__main__":
    with exclusive(OUT):
        export()
