"""Combine the verified local masters and export an isolated synthetic frontend fixture."""
from collections import Counter
import json
from pathlib import Path
import re
import sys
import unicodedata
from uuid import UUID, NAMESPACE_URL, uuid5

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "drive-rename"))
from catalogue import RECOVERY, blob, csv_file, digest, read, require, save

VIDEO = RECOVERY / "LV02B8_DRIVE_RENAME/LV02B10_MASTER_CATALOGUE/master_video_catalogue.json"
PDF = RECOVERY / "LV02C_PDF_CATALOGUE/master_pdf_catalogue.json"
OUT = RECOVERY / "LV02D_UNIFIED_RESOURCE_CATALOGUE"
LEVELS = ["N1", "N2", "N3", "N4", "N5"]
ORDER = ("course_order", "section_order", "lesson_order", "source_teaching_position", "source_order_corroborated")
MOCK_FIELDS = {"resource_id", "public_resource_code", "resource_type", "japanese_title", "english_title",
               "search_aliases", "jlpt_level", "category", "course", "is_mock"}


def normalize(value):
    text = unicodedata.normalize("NFKC", value).casefold()
    # Match ordinary katakana and hiragana, including iteration marks.
    text = "".join(chr(ord(c) - 0x60) if "\u30a1" <= c <= "\u30f6" or c in "ヽヾ" else c for c in text)
    text = unicodedata.normalize("NFC", text)
    return " ".join("".join(c if unicodedata.category(c)[0] in "LMN" else " " for c in text).split())


def ordered_strings(values):
    return sorted({v.strip() for v in values if v and v.strip()}, key=lambda v: (normalize(v), v))


def unify(source, kind):
    video = kind == "video"
    if video:
        code = f"VID-{source['jlpt_level']}-{source['course_slug'].upper()}-{source['source_lesson_id']}"
        aliases = [source["original_filename"], source["current_filename"]]
        storage = {"file_id": source["google_drive_file_id"], "folder": source["drive_folder"]}
    else:
        code = f"PDF-{source['library_id']}"
        aliases = [*source["search_aliases"], source["current_filename"], source["display_title"]]
        storage = {"path": source["relative_local_path"], "sha256": source["sha256"],
                   "duplicate_paths": source["exact_duplicate_paths"]}
    return {
        "resource_id": source["resource_id"], "public_resource_code": code, "resource_type": kind,
        "japanese_title": source["japanese_title"], "english_title": source["english_title"],
        "search_aliases": ordered_strings(aliases), "jlpt_level": source["jlpt_level"],
        "jlpt_levels": [source["jlpt_level"]] if video else source["jlpt_levels"],
        "category": "JLPT" if video else source["category"], "subcategory": source["course_slug"] if video else source["subcategory"],
        "course": {"slug": source["course_slug"], "title": source["course_title"]} if video else None,
        "section": {"id": source["section_id"], "title": source["section_title"]} if video else None,
        "teaching_order": {field: source[field] for field in ORDER} if video else None,
        "title_confidence": source["title_confidence"],
        "review_status": ("pending_review" if source["verification_status"] == "pending_review" else "renamed_verified")
                         if video else source["review_status"],
        "distribution_rights_status": "unverified" if video else source["distribution_rights_status"],
        "publication_eligible": False, "storage_provider": "google_drive" if video else "local_filesystem",
        "private_storage_reference": storage, "source_metadata": source,
    }


def search_row(r):
    course, section = r["course"] or {}, r["section"] or {}
    values = [r["japanese_title"], r["english_title"], *r["search_aliases"], *r["jlpt_levels"],
              r["public_resource_code"], r["category"], r["subcategory"], course.get("slug"),
              course.get("title"), section.get("title")]
    # Keep compact variants for punctuation and space-insensitive lookups.
    forms = {normalize(v) for v in values if v}
    forms |= {v.replace(" ", "") for v in forms}
    return {"resource_id": r["resource_id"], "public_resource_code": r["public_resource_code"],
            "normalized_terms": sorted(forms - {""})}


def mock_catalogue():
    examples = [
        ("MOCK-VID-001", "video", "サンプル文法レッスン", "Demo grammar lesson", "N3", "JLPT", "Demo course"),
        ("MOCK-PDF-001", "pdf", "サンプル読解ワークシート", "Demo reading worksheet", "N4", "JLPT", None),
        ("MOCK-PDF-002", "pdf", "サンプル語彙カード", "Demo vocabulary cards", "N5", "JLPT", None),
    ]
    return [{"resource_id": str(uuid5(NAMESPACE_URL, "neverlost-japan:synthetic:" + code)),
             "public_resource_code": code, "resource_type": kind, "japanese_title": ja, "english_title": en,
             "search_aliases": [code, ja, en], "jlpt_level": level, "category": category, "course": course,
             "is_mock": True} for code, kind, ja, en, level, category, course in examples]


def model_schema():
    string = {"type": "string"}
    nullable = {"type": ["string", "null"]}
    level = {"enum": [*LEVELS, None]}
    props = {
        "resource_id": {"type": "string", "format": "uuid"},
        "public_resource_code": {"type": "string", "pattern": "^(VID-N[1-5]-[A-Z0-9_-]+-[0-9]+|PDF-JP-[0-9]+)$"},
        "resource_type": {"enum": ["video", "pdf"]}, "japanese_title": nullable, "english_title": nullable,
        "search_aliases": {"type": "array", "items": string, "uniqueItems": True},
        "jlpt_level": level, "jlpt_levels": {"type": "array", "items": {"enum": LEVELS}, "uniqueItems": True},
        "category": nullable, "subcategory": nullable,
        "course": object_or_null({"slug": string, "title": nullable}),
        "section": object_or_null({"id": string, "title": nullable}),
        "teaching_order": object_or_null({**{k: {"type": ["integer", "null"]} for k in ORDER[:-1]},
                                           ORDER[-1]: {"type": "boolean"}}),
        "title_confidence": string, "review_status": string, "distribution_rights_status": string,
        "publication_eligible": {"const": False}, "storage_provider": {"enum": ["google_drive", "local_filesystem"]},
        "private_storage_reference": {"type": "object"},
        "source_metadata": {"type": "object", "description": "Unmodified source row. Private for both resource types."},
    }
    return {"$schema": "https://json-schema.org/draft/2020-12/schema", "title": "Never Lost Japan private resource catalogue",
            "type": "array", "items": {"type": "object", "required": list(props),
                                      "additionalProperties": False, "properties": props}}


def object_or_null(properties):
    return {"type": ["object", "null"], "properties": properties, "required": list(properties),
            "additionalProperties": False}


def check_sources():
    verification = (("catalogue_validation.json", VIDEO, "PASS"),
                    ("pdf_catalogue_validation.json", PDF, "PASS_WITH_REVIEW"))
    for filename, path, status in verification:
        v = read(path.with_name(filename))
        require(v["status"] == status and v["export_sha256"][path.name] == digest(path.read_bytes()),
                "Source verification or export hash mismatch: " + path.name)


def validate(rows, videos, pdfs, mocks, index, schema):
    require((len(videos), len(pdfs), len(rows)) == (1937, 727, 2664), "Unexpected record totals")
    for field in ("resource_id", "public_resource_code"):
        require(len({r[field] for r in rows}) == len(rows), "Duplicate " + field)
    require(all(str(UUID(r["resource_id"])) == r["resource_id"] for r in rows), "Invalid UUID")
    require(all(re.fullmatch(schema["items"]["properties"]["public_resource_code"]["pattern"], r["public_resource_code"])
                and set(r) == set(schema["items"]["required"]) for r in rows), "Schema or resource code mismatch")
    require([r["source_metadata"] for r in rows if r["resource_type"] == "video"] == videos
            and [r["source_metadata"] for r in rows if r["resource_type"] == "pdf"] == pdfs,
            "Source metadata or original order changed")
    lessons = [(r["jlpt_level"], r["source_metadata"]["course_slug"], r["source_metadata"]["source_lesson_id"])
               for r in rows if r["resource_type"] == "video"]
    require(len(set(lessons)) == 1937, "Composite lesson identity conflict")
    require(all(tuple(r["teaching_order"][k] for k in ORDER) == tuple(s[k] for k in ORDER)
                for r, s in zip(rows[:len(videos)], videos)), "Teaching order altered")
    pending = Counter(r["resource_type"] for r in rows if r["review_status"] == "pending_review")
    technical = Counter(r["pdf_open_status"] for r in pdfs)
    require(pending == {"video": 2, "pdf": 5} and technical["REPAIRED_ON_OPEN"] == 2
            and technical["OPEN_ERROR: FileDataError"] == 1, "Pending review or technical flags changed")
    held = {r["source_metadata"]["source_lesson_id"] for r in rows if r["resource_type"] == "video"
            and r["review_status"] == "pending_review"}
    require(held == {1450, 1705}, "Held video identities changed")
    require(not any(r["publication_eligible"] for r in rows), "An unverified resource is marked publishable")
    require(normalize("ＪＬＰＴ Ｎ３") == "jlpt n3" and normalize("ｶﾞｯｺｳ") == normalize("がっこう")
            and normalize("カ\u3099") == "が" and normalize("ＡＢＣ.PDF") == "abc pdf", "Normalization regression")
    require(len(index) == len(rows) and all(r["normalized_terms"] for r in index), "Incomplete search index")
    encoded_mock = blob(mocks).decode()
    sensitive = {s["google_drive_file_id"] for s in videos} | {s["sha256"] for s in pdfs} | {
        s["relative_local_path"] for s in pdfs} | {r["resource_id"] for r in rows}
    require(all(set(m) == MOCK_FIELDS and m["is_mock"] and m["public_resource_code"].startswith("MOCK-") for m in mocks)
            and not any(value in encoded_mock for value in sensitive)
            and not re.search(r"[A-Za-z]:[\\/]|https?://|[a-f0-9]{64}", encoded_mock),
            "Frontend export contains private or live resource data")
    return pending, technical


def export():
    check_sources()
    videos, pdfs = read(VIDEO), read(PDF)
    rows = [unify(r, kind) for kind, data in (("video", videos), ("pdf", pdfs)) for r in data]
    index = [search_row(r) for r in rows]
    schema, mocks = model_schema(), mock_catalogue()
    pending, technical = validate(rows, videos, pdfs, mocks, index, schema)
    OUT.mkdir(parents=True, exist_ok=True)
    objects = {"unified_resource_catalogue.private.json": rows, "resource_schema.json": schema,
               "search_index.private.json": {"normalization": "nfkc-casefold-kanafold-v1", "records": index},
               "frontend_mock_catalogue.json": mocks}
    for name, value in objects.items():
        save(OUT / name, value)
    csv_rows = [{k: json.dumps(v, ensure_ascii=False, separators=(",", ":")) if isinstance(v, (dict, list))
                 else v for k, v in r.items()} for r in rows]
    csv_file(OUT / "unified_resource_catalogue.private.csv", csv_rows, list(rows[0]))
    save(OUT / "resource_schema.sql", Path(__file__).with_name("schema.sql").read_bytes())
    output_names = [*objects, "unified_resource_catalogue.private.csv", "resource_schema.sql"]
    save(OUT / "resource_validation.json", {
        "status": "PASS", "resource_count": len(rows), "resources_by_type": {"video": len(videos), "pdf": len(pdfs)},
        "unique_uuids": len(rows), "unique_public_codes": len(rows), "publication_eligible_count": 0,
        "pending_review_by_type": dict(pending), "held_video_source_lesson_ids": [1450, 1705],
        "pdf_open_status_counts": dict(technical), "source_metadata_preserved": True, "teaching_order_preserved": True,
        "frontend_mock_rows": len(mocks), "frontend_private_data_leaks": 0,
        "source_sha256": {p.relative_to(RECOVERY).as_posix(): digest(p.read_bytes()) for p in (VIDEO, PDF)},
        "export_sha256": {name: digest((OUT / name).read_bytes()) for name in output_names},
    })
    save(OUT / "LV02D_REPORT.md", """# LV-02D · Unified resource catalogue

## English

The export contains 2,664 unique resources: 1,937 videos and 727 PDFs. Existing UUIDs, source lesson IDs, stored teaching order, and every source field were preserved. Two video and five PDF reviews remain pending. Two PDF repair-on-open flags and one PDF open error were retained.

Video codes use the recovered level, course slug, and lesson ID. PDF codes use the permanent library ID. Treat these codes as immutable after import. Search uses NFKC, case folding, and kana folding, with spaced and compact forms for filename aliases, codes, levels, courses, and categories. No translations were added.

All live resources remain non-publishable. The private files include storage references and full source metadata. The frontend fixture contains three synthetic resources and no real identifiers or storage data. The SQL is a future Supabase proposal and was not applied.

## සිංහල

එකාබද්ධ නාමාවලියට අනන්‍ය සම්පත් 2,664ක් ඇතුළත් වේ. එයින් වීඩියෝ 1,937ක් සහ PDF 727ක් වේ. පවතින UUID, පාඩම් හැඳුනුම් අංක, ඉගැන්වීම් අනුපිළිවෙළ සහ සියලු මූලාශ්‍ර ක්ෂේත්‍ර සුරැකිණි. වීඩියෝ දෙකක් සහ PDF පහක් සමාලෝචනයට රඳවා ඇත. විවෘත කිරීමේදී අලුත්වැඩියා වූ PDF දෙකේ සලකුණු සහ විවෘත කළ නොහැකි PDF එකේ සලකුණ ද සුරැකිණි.

සම්පත් කේත ගොනු නමෙන් හෝ මාතෘකාවෙන් වෙනස් නොවේ. සෙවුම Unicode අක්ෂර, පළල වෙනස්කම් සහ ඉංග්‍රීසි අකුරු ප්‍රමාණ වෙනස්කම් සාමාන්‍යකරණය කරයි. පරිවර්තන එකතු කර නැත.

සැබෑ සම්පත් ප්‍රකාශනයට සුදුසු ලෙස සලකුණු කර නැත. ඉදිරිපස සංවර්ධනය සඳහා කෘත්‍රිම උදාහරණ තුනක් ඇත. ගබඩා හැඳුනුම් අංක සහ අනෙකුත් පෞද්ගලික තොරතුරු පෞද්ගලික ගොනුවල පමණක් ඇත. යෝජිත Supabase SQL දත්ත සමුදායක ක්‍රියාත්මක කර නැත.
""".encode())
    print(f"PASS: {len(rows)} resources, {len(mocks)} synthetic frontend fixtures")


if __name__ == "__main__":
    export()
