import argparse
from collections import Counter, defaultdict
from contextlib import closing
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import sqlite3
import sys
from uuid import NAMESPACE_URL, uuid5

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "drive-rename"))
from catalogue import RECOVERY, csv_file, digest, read, require, save

DEFAULT_ROOT = Path.home() / "Desktop/PDF"
OUT = RECOVERY / "LV02C_PDF_CATALOGUE"
REPORTS = ("inventory.json", "inventory_v6.json", "master_cleanup_plan.json",
           "content_evidence.json", "ocr_evidence.json", "content_duplicate_comparison.json",
           "manual_review_manifest.json")
KANA = re.compile(r"[\u3041-\u30fa]")
OTHER_SCRIPT = re.compile(r"[\u2e80-\u9fff\uac00-\ud7a3\u0d80-\u0dff\u0400-\u052f]")
INVALID = re.compile(r'[<>:"/\\|?*\x00-\x1f]|[ .]$|^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)', re.I)


def posix(path):
    return PurePosixPath(path.replace("\\", "/")).as_posix()


def scan(root, cache=None):
    paths = sorted(p for p in root.rglob("*") if p.is_file() and p.suffix.lower() == ".pdf")
    if cache is not None:
        require(set(cache) == {p.relative_to(root).as_posix() for p in paths}, "Hash scan membership changed")
    observed = {}
    for n, p in enumerate(paths, 1):
        rel = p.relative_to(root).as_posix()
        require(p.resolve().is_relative_to(root), "PDF path leaves library root")
        a = p.stat()
        if cache is None:
            with p.open("rb") as stream:
                sha = hashlib.file_digest(stream, "sha256").hexdigest()
        else:
            sha, size, mtime = cache[rel]
            require((size, mtime) == (a.st_size, a.st_mtime_ns), "PDF changed after hash scan")
        b = p.stat()
        require((a.st_size, a.st_mtime_ns) == (b.st_size, b.st_mtime_ns), "PDF changed during hash scan")
        observed[rel] = (sha, b.st_size)
        if cache is None and n % 200 == 0:
            print(f"Hashed {n}/{len(paths)} PDFs", flush=True)
    return observed


def historical_metadata(root):
    reports = root / "Reports"
    source = {n: read(reports / n) for n in REPORTS}
    chosen = sorted(reports.glob("Backend_Export*/library_catalog.private.json"))[-1]
    organization = sorted(reports.glob("library_organization_*.json"))[-1]
    org = read(organization)
    backend = read(chosen)
    db_path = root / "Database/catalog.sqlite"
    with closing(sqlite3.connect(db_path.as_uri() + "?mode=ro", uri=True)) as db:
        require(db.execute("PRAGMA quick_check").fetchone() == ("ok",), "Catalogue database failed quick_check")
        db_files = {posix(p): (sha, size) for p, sha, size in db.execute(
            "SELECT relative_path, sha256, byte_size FROM physical_files JOIN file_blobs USING(blob_id)")}
        rights = db.execute("SELECT count(*) FROM publication_reviews").fetchone()[0]
        require(rights == 0, "Publication decisions changed; reconcile before export")
    require(db_files == {f["storage_path"]: (f["sha256"], f["size_bytes"]) for f in backend["files"]},
            "Backend export no longer matches the local catalogue")
    paths = {posix(r["relative_path"]): r for r in source["inventory_v6.json"]}
    first = defaultdict(set)
    for r in source["inventory.json"]:
        first[r["sha256"]].add(r["original_filename"])
    plan = {r["sha256"]: r for r in source["master_cleanup_plan.json"]}
    decisions = {r["sha256"]: r for r in source["manual_review_manifest.json"]["operations"]}
    organization_by_id = {row["permanent_id"]: row for row in org["files"]}
    extracted = defaultdict(list)
    ocr = source["ocr_evidence.json"]
    for r in source["content_evidence.json"] + (ocr["records"] if isinstance(ocr, dict) else ocr):
        extracted[r["sha256"]].append(r)
    names = [*(reports/n for n in REPORTS), organization, chosen, db_path]
    return backend, db_files, paths, first, plan, decisions, organization_by_id, extracted, source, names


def titles(doc, decision):
    title = doc["title"]
    approved = decision.get("effective") == "RENAME"
    japanese = title if KANA.search(title) else None
    english = title if not OTHER_SCRIPT.search(title) and not japanese and re.search(r"[A-Za-z]", title) and (
        doc["languages"] == ["en"] or approved) else None
    confidence = ("verified" if doc["title_verified"] else
                  "approved_filename" if approved else "provisional_display_title")
    return title, japanese, english, confidence


def csv_view(rows):
    return [{k: json.dumps(v, ensure_ascii=False, separators=(",", ":")) if isinstance(v, (list, dict)) else v
             for k, v in row.items()} for row in rows]


def export(root, observed):
    backend, expected, paths, first, plan, decisions, org, evidence, source, names = historical_metadata(root)
    files = {f["id"]: f for f in backend["files"]}
    counts = Counter(sha for sha, size in observed.values())
    missing = sorted(expected.keys() - observed.keys())
    extra = sorted(observed.keys() - expected.keys())
    mismatches = sorted(p for p in expected.keys() & observed.keys() if expected[p] != observed[p])
    invalid = sorted(p for p in observed if any(INVALID.search(s) or len(s.encode("utf-16-le")) > 510
                                               for s in PurePosixPath(p).parts))
    resources = []
    conflicts = []
    comparisons = source["content_duplicate_comparison.json"]["pairs"]
    recorded_pairs = {(r["sha256_a"], r["sha256_b"], r["source_status"]) for r in backend["content_comparisons"]}
    require(recorded_pairs == {(r["sha256_a"], r["sha256_b"], r["status"]) for r in comparisons},
            "Duplicate comparison evidence disagrees with backend export")
    for d in sorted(backend["documents"], key=lambda r: r["canonical_file_id"]):
        f = files[d["canonical_file_id"]]
        sha, path = f["sha256"], f["storage_path"]
        entry = org[f["id"]]
        prior = paths[posix(entry["old_path"])]
        require(sha == prior["sha256"] == entry["sha256"] and posix(entry["new_path"]) == path,
                "Organization history mismatch for " + f["id"])
        decision = decisions.get(sha, {})
        title, ja, en, confidence = titles(d, decision)
        author = None
        # These approved filenames explicitly name their authors.
        for name in ("東井義雄", "ジョージ・オーウェル"):
            if decision.get("effective") == "RENAME" and title.endswith(" - " + name):
                author = name
        copy_paths = sorted(files[x]["storage_path"] for x in d["file_ids"] if x != f["id"])
        require(all(expected[p] == expected[path] for p in copy_paths), "Duplicate registry conflict")
        page_counts = {n for n in [f["page_count"], *(r.get("page_count") for r in evidence[sha])] if n is not None}
        if len(page_counts) > 1:
            conflicts.append({"id": f["id"], "issue": "conflicting_page_counts", "values": sorted(page_counts)})
        page_count = f["page_count"] if f["page_count"] is not None else (next(iter(page_counts)) if len(page_counts) == 1 else None)
        if d["category"] == "JLPT" and len(d["jlpt_levels"]) == 1:
            route = PurePosixPath(path).parts
            if route[:2] != ("Library", "Technical_Review") and route[:3] != ("Library", "JLPT", d["jlpt_levels"][0]):
                conflicts.append({"id": f["id"], "issue": "jlpt_level_folder_conflict", "values": [d["jlpt_levels"], path]})
        metadata_titles = {x["metadata"]["title"] for x in evidence[sha] if x.get("metadata", {}).get("title")}
        aliases = sorted((first.get(sha, set()) | {prior["original_filename"], title}
                          | {PurePosixPath(posix(entry["old_path"])).stem}) - {None, ""}, key=lambda s: (s.casefold(), s))
        resource = {
            "resource_id": str(uuid5(NAMESPACE_URL, "neverlost-japan:pdf:sha256:" + sha)),
            "library_id": f["id"], "original_filename": prior["original_filename"],
            "current_filename": f["filename"], "display_title": title, "japanese_title": ja, "english_title": en,
            "search_aliases": aliases, "jlpt_level": d["jlpt_levels"][0] if len(d["jlpt_levels"]) == 1 else None,
            "jlpt_levels": d["jlpt_levels"], "category": None if d["category"] == "UNKNOWN" else d["category"],
            "subcategory": None if d["subcategory"] == "UNKNOWN" else d["subcategory"],
            "author": author, "publisher": None, "page_count": page_count, "file_size_bytes": f["size_bytes"],
            "sha256": sha, "relative_local_path": path, "title_confidence": confidence,
            "classification_confidence": d["classification_confidence"],
            "review_status": "pending_review" if f["review_pending"] else "organized",
            "distribution_rights_status": "unverified_local_only",
            "storage_status": "missing" if path in missing else "checksum_or_size_mismatch" if path in mismatches else "local_hash_verified",
            "pdf_open_status": f["pdf_open_status"], "exact_duplicate_paths": copy_paths,
            "cleanup_decision": plan.get(sha, {}).get("action"),
            "embedded_title_evidence": sorted(metadata_titles),
        }
        resources.append(resource)
    require(len(resources) == len({r["sha256"] for r in resources}), "Master rows must have unique expected hashes")
    queue = []
    for r in resources:
        if r["review_status"] == "pending_review" or r["pdf_open_status"] != "PAGE_COUNT_READ" or r["storage_status"] != "local_hash_verified":
            queue.append({k: r[k] for k in ("resource_id", "library_id", "current_filename", "relative_local_path",
                                           "review_status", "pdf_open_status", "storage_status", "distribution_rights_status")})
    missing_metadata = {k: sum(r[k] is None for r in resources) for k in
                        ("japanese_title", "english_title", "jlpt_level", "category", "subcategory", "author", "publisher", "page_count")}
    current_bytes = sum(size for sha, size in observed.values())
    unique_sizes = {sha: size for sha, size in observed.values()}
    pending = sum(r["review_status"] == "pending_review" for r in resources)
    actual_dupes = sum(n-1 for n in counts.values())
    bytes_unique = sum(unique_sizes.values())
    clean = not (missing or extra or mismatches or invalid or conflicts)
    validation = {
        "status": ("PASS_WITH_REVIEW" if queue else "PASS") if clean else "REVIEW_REQUIRED", "library_root": str(root),
        "physical_pdfs": len(observed), "unique_pdfs": len(counts), "exact_duplicate_copies": actual_dupes,
        "catalogue_records": len(resources), "organized": len(resources) - pending, "pending_review": pending,
        "review_queue_records": len(queue),
        "missing_files": missing, "unregistered_files": extra, "size_or_hash_mismatches": mismatches,
        "invalid_filenames": invalid, "classification_or_metadata_conflicts": conflicts, "missing_metadata": missing_metadata,
        "physical_storage_bytes": current_bytes, "unique_storage_bytes": bytes_unique,
        "duplicate_storage_bytes": current_bytes-bytes_unique,
        "historical_duplicate_comparison": backend["content_comparisons"],
        "title_confidence_counts": dict(Counter(r["title_confidence"] for r in resources)),
        "file_open_status_counts": dict(Counter(f["pdf_open_status"] for f in files.values())),
        "distribution_approved": 0, "source_sha256": {p.relative_to(root).as_posix(): digest(p.read_bytes()) for p in names},
    }
    OUT.mkdir(parents=True, exist_ok=True)
    save(OUT / "master_pdf_catalogue.json", resources)
    csv_file(OUT / "master_pdf_catalogue.csv", csv_view(resources), list(resources[0]))
    csv_file(OUT / "pdf_review_queue.csv", queue,
             ["resource_id", "library_id", "current_filename", "relative_local_path", "review_status",
              "pdf_open_status", "storage_status", "distribution_rights_status"])
    validation["export_sha256"] = {name: digest((OUT/name).read_bytes()) for name in
                                   ("master_pdf_catalogue.json", "master_pdf_catalogue.csv", "pdf_review_queue.csv")}
    save(OUT / "pdf_catalogue_validation.json", validation)
    gib = 1024**3
    save(OUT / "LV02C_REPORT.md", f"""# LV-02C · PDF catalogue integration

## English

The live scan hashed {len(observed):,} physical PDFs under the desktop PDF library. It found {len(counts):,} unique SHA-256 values and {actual_dupes:,} exact copies. The master catalogue has {len(resources):,} entries, including {len(resources)-pending:,} organized and {pending} pending review. Missing files: {len(missing)}. Unregistered files: {len(extra)}. Hash or size mismatches: {len(mismatches)}. Invalid filenames: {len(invalid)}. Classification or metadata conflicts: {len(conflicts)}.

Storage is {current_bytes/gib:.2f} GiB as stored and {bytes_unique/gib:.2f} GiB for one copy per hash. The existing report includes six content comparisons across different hashes. Those comparisons retain their prior status. The review queue also includes known PDF-open or repair flags. Distribution rights remain unverified for every record.

Each unique hash receives a stable UUID. Titles and aliases come from recorded decisions and filenames. Japanese titles use recorded wording containing kana. English titles require a recorded English language designation or an approved filename with English wording. Other display titles remain searchable. Unavailable metadata is null, and embedded title evidence is retained separately. PDF page counts use existing evidence. No OCR or file changes were performed. Additional cost was zero.

## සිංහල

ඩෙස්ක්ටොප් PDF පුස්තකාලයේ ගොනු {len(observed):,}ක SHA-256 අගයන් පරීක්ෂා කරන ලදී. අනන්‍ය PDF {len(counts):,}ක් සහ සමාන පිටපත් {actual_dupes:,}ක් හමු විය. නාමාවලියේ සංවිධානය කළ වාර්තා {len(resources)-pending:,}ක් සහ සමාලෝචනයට ඉතිරි වාර්තා {pending}ක් ඇත. අතුරුදන් ගොනු {len(missing)}කි. ප්‍රමාණය හෝ SHA-256 අගය නොගැළපුණු ගොනු {len(mismatches)}කි. වලංගු නොවන ගොනු නාම {len(invalid)}කි. වර්ගීකරණ හෝ පාරදත්ත ගැටුම් {len(conflicts)}කි.

සියලු පිටපත් සඳහා {current_bytes/gib:.2f} GiB අවශ්‍යය. අනන්‍ය ගොනු සඳහා {bytes_unique/gib:.2f} GiB අවශ්‍යය. මුල් නාම, වර්ගීකරණ සහ සමාලෝචන තීරණ භාවිත කළේය. නොදන්නා දත්ත හිස්ව තබා ඇත. බෙදාහැරීමේ හිමිකම් තහවුරු වී නැත. නැවත OCR සිදු නොකළ අතර PDF ගොනු වෙනස් නොකළේය. අමතර වියදම ශුන්‍යය.
""".encode())
    print(json.dumps({k: validation[k] for k in ("status","physical_pdfs","unique_pdfs","exact_duplicate_copies",
                    "organized","pending_review","physical_storage_bytes","unique_storage_bytes",
                    "classification_or_metadata_conflicts","file_open_status_counts","missing_metadata")}, ensure_ascii=True))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export an existing PDF library without modifying source files")
    parser.add_argument("--root", type=Path, default=DEFAULT_ROOT)
    parser.add_argument("--hash-scan", type=Path, help="Reuse hashes from a just-completed scan after checking paths, sizes and mtimes")
    args = parser.parse_args()
    root = args.root.resolve()
    require((root / "Library").is_dir() and (root / "Reports").is_dir(), f"PDF library unavailable at {root}")
    export(root, scan(root, read(args.hash_scan) if args.hash_scan else None))
