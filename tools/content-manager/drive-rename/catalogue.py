import collections
import csv
import hashlib
import json
import os
import re
import tempfile
import unicodedata
from pathlib import Path

from drive_api import FOLDER, SafetyError

ROOT = Path(__file__).resolve().parents[3]
RECOVERY = ROOT / "NeverLost_Recovery"
OUT = RECOVERY / "LV02B8_DRIVE_RENAME"
PRIMARY = RECOVERY / "NeverLost_catalogue_post_muse_review.json"
SNAP = RECOVERY / "recovery_20261209_002339_683"
PLAN = "rename_plan.private.json"
BACKUP = "original_filename_backup.private.json"

def require(condition, message):
    if not condition:
        raise SafetyError(message)

def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))

def blob(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2, sort_keys=True) + "\n").encode()

def digest(data):
    return hashlib.sha256(data).hexdigest()

def save(path, data):
    if not isinstance(data, bytes):
        data = blob(data)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        try:
            temp.write(data)
            temp.flush()
            os.fsync(temp.fileno())
        except BaseException:
            temp.close()
            os.unlink(temp.name)
            raise
    os.replace(temp.name,path)

def csv_file(path, rows, fields):
    import io
    stream = io.StringIO(newline="")
    writer = csv.DictWriter(stream,fields,extrasaction="ignore")
    writer.writeheader()
    writer.writerows(rows)
    save(path,stream.getvalue().encode("utf-8-sig"))

def key(r):
    return (r["level"], r["courseSlug"], int(r["sourceLessonId"]))

def index(rows):
    out = {key(r):r for r in rows}
    require(len(out)==len(rows), "Duplicate composite lesson identity")
    return out

REPLACE = dict(zip('<>:"/\\|?*','＜＞：＂／＼｜？＊'))
def filename(number, title):
    require(isinstance(title,str) and title.strip() and str(number).isascii() and str(number).isdigit(), "Invalid lesson ID or title")
    mapped = []
    changes = []
    for i,ch in enumerate(title):
        new = REPLACE.get(ch, "＿" if ord(ch)<32 or ord(ch)==127 else ch)
        if new != ch:
            changes.append({"titleOffset":i,"original":ch,"replacement":new})
        mapped.append(new)
    name = f"{number} - {''.join(mapped)}.mp4"
    require(len(name.encode("utf-16-le")) <= 510 and len(name.encode()) <= 255,
            "Filename exceeds supported component length")
    return name,changes

def folded(name):
    return unicodedata.normalize("NFC",name).casefold().rstrip(" .")

def classify(row, captured):
    title = row["selectedDisplayTitleJa"]
    if not title:
        return "UNRESOLVED","No selected title"
    if captured and title == captured:
        return "VERIFIED_ORIGINAL","Exact ID and title in the archived publisher course capture"
    review = row.get("sampleVerification",{})
    if review.get("reviewStatus") == "partial_or_conflicting":
        return "PARTIALLY_VERIFIED","Partial or conflicting item-level playback evidence"
    if row["userSampleConfirmed"]:
        return "USER_CONFIRMED","User-confirmed sample content"
    if review.get("reviewStatus") == "content_supported" or row["selectedTitleStatus"]=="user_image_content_anchor_not_original_title":
        return "SAMPLE_SUPPORTED","Item-level playback or screenshot supports content"
    if row["existingTitleJa"]:
        return "PARTIALLY_VERIFIED","Preserved historical or previously reported title; exact publisher wording unverified"
    return "INFERRED_EDITORIAL","Unverified textbook candidate or editorial prediction"

def sources():
    pred = RECOVERY/"NeverLost_final_prediction"
    return [PRIMARY,SNAP/"mapping_files/recovered_video_mapping.json",SNAP/"reports/recovered_catalogue.json",
            SNAP/"course_structure/recovered_course_structure.json",RECOVERY/"course_structure/kanji-titles-n3.json",
            pred/"master_catalogue_predictions.json",pred/"all_video_filename_predictions.csv"]

def catalogue():
    paths = sources()
    main, mapping, db, structure, capture, predictions = map(read,paths[:6])
    records, historical, legacy, earlier = (index(rows) for rows in (
        main["lessons"],mapping["videos"],db["lessons"],predictions["lessons"]))
    with paths[6].open(encoding="utf-8-sig",newline="") as file:
        proposals = index(list(csv.DictReader(file)))
    require(len(records)==2015 and records.keys()==legacy.keys()==earlier.keys(),"Catalogue identity sets disagree")
    require(len(historical)==1937 and set(historical)==set(proposals)=={k for k,r in records.items() if r["hasHistoricalDriveMapping"]},"Historical mapping sets disagree")
    ids=[r["googleDriveFileId"] for r in historical.values()]
    require(all(ids) and len(set(ids))==len(ids),"Missing or duplicate historical Drive ID")
    courses=structure["courses"]
    order={}
    for c in courses:
        for s in c["sections"]:
            for l in s["lessons"]:
                k=(c["level"],c["courseSlug"],l["sourceLessonId"])
                require(k not in order,"Duplicate position record")
                order[k]=(c["courseSortOrder"],s["sectionId"],s["sectionSortOrder"],l["lessonSortOrder"])
    audit=set(index(structure["auditIdentitiesWithoutLegacySection"]))
    require(set(order).isdisjoint(audit) and set(order)|audit==set(records),"Incomplete course structure")
    captured={r["lessonId"]:r["title"] for r in capture["lessons"]}
    out=[]
    for k,r in records.items():
        old=legacy[k]
        pos=(old["courseSortOrder"],r["sectionId"],r["sectionSortOrder"],r["lessonSortOrder"])
        require(k not in order or pos==order[k],"Stored course order differs")
        title=r["selectedDisplayTitleJa"]
        require(not r["existingTitleJa"] or r["existingTitleJa"]==title,"Existing title superseded")
        kind,basis=classify(r,captured.get(k[2]) if k[:2]==("N3","kanji") else None)
        h=historical.get(k,{})
        target,changes=(None,[])
        if h:
            require(h["historicalStoragePath"]==r["historicalStoragePath"]==old["historicalStoragePath"]
                    and h["googleDriveFileId"]==old["googleDriveFileId"]
                    and h["historicalVideoFilename"]==r["historicalVideoFilename"]==f"{k[2]}.mp4",
                    "Historical path, ID or filename disagrees")
            require(h["historicalStoragePath"]==f"{k[0]}/{k[1]}/{k[2]}.mp4","Unexpected historical path")
            target,changes=filename(k[2],title)
            require(target==r["proposedFilename"]==earlier[k]["proposedFilename"]==proposals[k]["proposedFilename"],"Filename proposals disagree")
        out.append({**r,"identity":"/".join(map(str,k)), "courseSortOrder":old["courseSortOrder"],
                    "titleClassification":kind,"classificationBasis":basis,"historicalId":h.get("googleDriveFileId"),
                    "databaseTitleEvidence":old["titleEvidenceStatus"],"exactIdentityEvidence":old["exactIdentityEvidence"],
                    "titleProvenance":old["provenance"].get("title"), "normalizations":changes,"proposedFilename":target})
    out.sort(key=lambda r:(r["level"],r["courseSortOrder"] or 999,r["sectionSortOrder"] or 999,r["lessonSortOrder"] or 999,r["sourceLessonId"]))
    metrics={"lessonIdentities":len(out),"historicalVideos":len(ids),"courses":len(courses),
             "sections":sum(len(c["sections"]) for c in courses),"storedOrder":len(order),
             "sourceOrderCorroborated":sum(r["sourceTeachingOrderCorroborated"] for r in out),
             "auditOnly":len(audit),"titlesAvailable":sum(bool(r["selectedDisplayTitleJa"]) for r in out),
             "classificationsAll":dict(collections.Counter(r["titleClassification"] for r in out)),
             "classificationsVideo":dict(collections.Counter(r["titleClassification"] for r in out if r["historicalId"])),
             "sources":{p.relative_to(RECOVERY).as_posix():digest(p.read_bytes()) for p in paths}}
    return out,metrics

def video(f):
    return f["mimeType"].startswith("video/") or f["name"].lower().endswith(".mp4")

def plan_rows(records, inventory):
    require(inventory["complete"],"Incomplete inventory")
    files=inventory["entries"]
    by_id={f["id"]:f for f in files}
    require(len(files)==len(by_id),"Repeated Drive ID in inventory")
    paths=collections.defaultdict(list)
    siblings=collections.defaultdict(list)
    identities=collections.defaultdict(list)
    for f in files:
        if f["mimeType"]==FOLDER:
            paths[(f["folderPath"],f["name"])].append(f["id"])
        for p in f["parents"]:
            siblings[(p,folded(f["name"]))].append(f["id"])
        match=re.fullmatch(r"([0-9]+)(?: - .+)?\.mp4",f["name"],re.I)
        if match and video(f):
            identities[(f["folderPath"],int(match[1]))].append(f["id"])
    repeated={i for group in [*identities.values(),*siblings.values()] if len(group)>1 for i in group}
    proposals=collections.Counter()
    rows=[]
    for r in records:
        if not r["historicalId"]:
            continue
        lev,course,num=key(r)
        actual=[n for n in ([course,"mock-test"] if course=="test" else [course]) if paths[lev,n]]
        folder=actual[0] if len(actual)==1 else course
        dest=r["proposedFilename"]
        file=by_id.get(r["historicalId"])
        directory=f"{lev}/{folder}"
        candidates=identities[directory,num]
        issues=[]
        if file is None:
            issues.append("historical_id_mismatch" if candidates else "missing")
        if len(actual)!=1 or len(paths[lev,folder])!=1 or len(paths["",lev])!=1:
            issues.append("ambiguous_or_missing_folder")
        identity_match=False
        if file:
            fid=file["id"]
            identity_match=(fid in candidates and file["folderPath"]==directory and
                            len(file["parents"])==1 and file["parents"]==paths[lev,folder])
            if not identity_match:
                issues.append("wrong_folder_or_filename_identity")
            if file["mimeType"]!="video/mp4" or file["name"] not in (r["historicalVideoFilename"],dest):
                issues.append("unexpected_type_or_name")
            if fid in repeated:
                issues.append("duplicate")
            if any(other!=fid for parent in file["parents"] for other in siblings[parent,folded(dest)]):
                issues.append("filename_conflict")
            if file.get("canRename") is not True:
                issues.append("permission_unknown" if file.get("canRename") is None else "permission_denied")
            if not file.get("version") and file.get("canRename") is True:
                issues.append("missing_version")
        if r.get("sampleVerification",{}).get("reviewStatus")=="partial_or_conflicting":
            issues.append("content_review_required")
        status="blocked" if issues else ("already_renamed" if file["name"]==dest else "safe")
        proposals[directory,folded(dest)]+=1
        rows.append({**{k:r[k] for k in ("identity","level","courseSlug","sourceLessonId","titleClassification","classificationBasis","selectedDisplayTitleJa","existingTitleJa","historicalId","historicalVideoFilename","proposedFilename")},
                     "expectedFolder":directory,"fileId":file["id"] if file else None,
                     "originalFilename":file["name"] if file else None,"originalParent":file["parents"][0] if file and len(file["parents"])==1 else None,
                     "matchStatus":status,"issues":issues,"compositeMatch":identity_match,"exactIdMatch":file is not None,
                     "snapshot":file,"executionStatus":"not_executed"})
    for row in rows:
        if proposals[row["expectedFolder"],folded(row["proposedFilename"])]>1:
            row["issues"].append("filename_conflict")
            row["matchStatus"]="blocked"
    tracked={r["historicalId"] for r in rows}
    unexpected=[f for f in files if video(f) and f["id"] not in tracked]
    return rows,unexpected,[f for f in files if f["id"] in repeated]

