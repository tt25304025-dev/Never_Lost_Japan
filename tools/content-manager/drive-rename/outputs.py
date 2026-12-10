from collections import Counter
from itertools import chain
from catalogue import *
from datetime import datetime,timezone

CSV_FIELDS=["identity","level","courseSlug","sourceLessonId","expectedFolder","originalFilename","proposedFilename",
            "selectedDisplayTitleJa","existingTitleJa","titleClassification","classificationBasis","exactIdMatch","compositeMatch","matchStatus","issues","executionStatus"]

def choose_pilot(rows):
    chosen=[]
    pool=[r for r in rows if r["matchStatus"]=="safe"]
    while pool and len(chosen)<5:
        def diversity(r):
            return (r["level"] not in {p["level"] for p in chosen}, r["titleClassification"] not in {p["titleClassification"] for p in chosen},
                    r["courseSlug"] not in {p["courseSlug"] for p in chosen})
        row=max(pool,key=diversity)
        chosen.append(row)
        pool.remove(row)
    return [r["identity"] for r in chosen]

def checksums(out):
    files=sorted(p for p in out.iterdir() if p.is_file() and p.name!="SHA256SUMS.txt" and p.suffix in (".json",".csv",".md",".txt"))
    save(out/"SHA256SUMS.txt","".join(f"{digest(p.read_bytes())}  {p.name}\n" for p in files).encode())

def build(out=OUT):
    records,counts=catalogue()
    inventory=read(out/"drive_inventory.private.json")
    rows,extras,dupes=plan_rows(records,inventory)
    statuses=Counter(r["matchStatus"] for r in rows)
    issues=Counter(chain.from_iterable(set(r["issues"]) for r in rows))
    folders=[f for f in inventory["entries"] if f["mimeType"]==FOLDER]
    videos=[f for f in inventory["entries"] if video(f)]
    pilot=choose_pilot(rows)
    snapshot_records=[{k:r[k] for k in ("fileId","identity","originalFilename","proposedFilename","originalParent","titleClassification","matchStatus","executionStatus","snapshot")} for r in rows]
    for f in extras:
        snapshot_records.append({"fileId":f["id"],"identity":None,"originalFilename":f["name"],"proposedFilename":None,
                                 "originalParent":f["parents"][0] if len(f["parents"])==1 else None,"titleClassification":"UNRESOLVED",
                                 "matchStatus":"unexpected","executionStatus":"excluded","snapshot":f})
    backup={"root":inventory["root"],"observedAt":inventory["observedAt"],"records":snapshot_records}
    plan={"schema":1,"sources":counts["sources"],"root":inventory["root"],"folders":folders,"pilot":pilot,"rows":rows,
          "backupSha256":digest(blob(backup)),"inventorySha256":digest((out/"drive_inventory.private.json").read_bytes())}
    checksum=digest(blob(plan))
    save(out/BACKUP,backup)
    save(out/PLAN,plan)
    save(out/"catalogue_classified.private.json",records)
    save(out/"rollback_plan.private.json",{"approvedPlanSha256":checksum,"backupSha256":plan["backupSha256"],
         "requiresJournalOwnership":True,"records":[{"fileId":r["fileId"],"identity":r["identity"],"parent":r["originalParent"],
         "from":r["proposedFilename"],"to":r["originalFilename"]} for r in rows if r["matchStatus"]=="safe"]})
    public=[{**r,"issues":"|".join(r["issues"])} for r in rows]
    csv_file(out/"rename_plan.csv",public,CSV_FIELDS)
    csv_file(out/"matched_videos.csv",[r for r in public if r["compositeMatch"] and r["exactIdMatch"]],CSV_FIELDS)
    csv_file(out/"unmatched_videos.csv",[r for r in public if not r["compositeMatch"] or not r["exactIdMatch"]]+[
             {"originalFilename":f["name"],"expectedFolder":f["folderPath"],"matchStatus":"unexpected"} for f in extras],CSV_FIELDS)
    csv_file(out/"duplicate_files.csv",[{"folder":f["folderPath"],"filename":f["name"]} for f in dupes],["folder","filename"])
    edits=[{"identity":r["identity"],"originalTitle":r["selectedDisplayTitleJa"],"outputFilename":r["proposedFilename"],**change}
           for r in records for change in r["normalizations"]]
    csv_file(out/"filename_normalization.csv",edits,["identity","originalTitle","outputFilename","titleOffset","original","replacement"])
    save(out/"pilot_rename_plan.json",{"planSha256":checksum,"selection":[{k:r[k] for k in CSV_FIELDS if k in r}
         for i in pilot for r in rows if r["identity"]==i]})
    summary={**counts,"observedAt":inventory["observedAt"],"currentVideos":len(videos),"folders":len(folders),"source":inventory["source"],
             "idMatches":sum(r["exactIdMatch"] for r in rows),"compositeMatches":sum(r["compositeMatch"] for r in rows),
             "missing":issues["missing"],"unexpected":len(extras),"duplicateFiles":len(dupes),
             "alreadyRenamed":sum(r["originalFilename"]==r["proposedFilename"] for r in rows),
             "safe":statuses["safe"],"blocked":statuses["blocked"],"filenameConflicts":issues["filename_conflict"],
             "issues":dict(issues),"checksummedVideos":sum(bool(f.get("md5Checksum")) for f in videos),
             "renamePermissionTrue":sum(f.get("canRename") is True for f in videos),"normalizationEdits":len(edits),
             "normalizedFiles":len({r["identity"] for r in edits}),"rollbackReady":all(r["originalParent"] and r["originalFilename"] for r in snapshot_records if r["fileId"]) and inventory["source"]=="owner API",
             "additionalCost":0,"planSha256":checksum}
    save(out/"drive_inventory_summary.json",summary)
    checksums(out)
    return summary

def report(out):
    s=read(out/"drive_inventory_summary.json")
    plan=read(out/PLAN)
    v=read(out/"verification.json") if (out/"verification.json").exists() else {}
    tests=read(out/"test_results.json") if (out/"test_results.json").exists() else {}
    def simple(row):
        return "| "+" | ".join(str(x).replace("|","\\|") for x in row)+" |"
    rows=[
        ("Historical videos / පැරණි වීඩියෝ",s["historicalVideos"]),
        ("Current videos / වත්මන් වීඩියෝ",s["currentVideos"]),
        ("Exact historical Drive IDs / ගැළපුණු පැරණි Drive ID",s["idMatches"]),
        ("Exact composite identities / ගැළපුණු සංයුක්ත අනන්‍යතා",s["compositeMatches"]),
        ("Missing / අතුරුදන්",s["missing"]),("Unexpected / අමතර",s["unexpected"]),("Duplicate files / අනුපිටපත්",s["duplicateFiles"]),
        ("Already renamed / දැනටමත් නම් වෙනස් කළ",s["alreadyRenamed"]),("Filename conflicts / නාම ගැටුම්",s["filenameConflicts"]),
        ("Rename permission confirmed / නම වෙනස් කිරීමට අවසර ඇති",s["renamePermissionTrue"]),
        ("MD5 available / MD5 අගය සහිත",s["checksummedVideos"]),
        ("Safe candidates / නම් වෙනස් කිරීමට සූදානම්",s["safe"]),("Blocked / රඳවා ඇති",s["blocked"])]
    titles=[(k,s["classificationsAll"].get(k,0),s["classificationsVideo"].get(k,0)) for k in
            ("VERIFIED_ORIGINAL","USER_CONFIRMED","SAMPLE_SUPPORTED","INFERRED_EDITORIAL","PARTIALLY_VERIFIED","UNRESOLVED")]
    pilot=read(out/"pilot_rename_plan.json")["selection"]
    commands=command_text(s["planSha256"])
    evidence={r["identity"]:r for r in read(out/"catalogue_classified.private.json")}
    blocked=[f"- {r['identity']} — {', '.join(r['issues'])}. "
             + evidence[r['identity']].get('sampleVerification',{}).get('notes','')
             for r in plan['rows'] if r['matchStatus']=='blocked']
    lines=["# LV-02B.8 · Google Drive rename review / ගොනු නාම වෙනස් කිරීමේ වාර්තාව","",
        f"Snapshot (UTC) {s['observedAt']}. Source: {s['source']}. Additional cost: 0. The preparation run made zero remote writes.",
        "",simple(("Measure / මිනුම","Count / ගණන")),"|---|---:|",*map(simple,rows),"","## Catalogue and title evidence","",
        f"The recovery contains {s['lessonIdentities']} unique lesson keys, {s['courses']} courses and {s['sections']} sections. Legacy order is available for {s['storedOrder']} lessons. The N3 Kanji capture independently corroborates {s['sourceOrderCorroborated']} teaching positions. Eight audit-only identities lack a video. All historical videos have a filename proposal.",
        "",simple(("Title evidence","All lessons","Mapped videos")),"|---|---:|---:|",*map(simple,titles),"",
        "VERIFIED_ORIGINAL requires exact publisher-capture text and lesson ID. Legacy database labels and five previously reported titles retain their text and provenance. Their exact publisher wording remains unconfirmed. The 15 user checks concern sample content. Of ten Muse checks, nine were reported exact and one partial. Cross-checking found eight supported and two partial or conflicting. One additional keyed screenshot supports content. No prediction acquired original-title status from sampling.",
        "",f"{s['normalizedFiles']} filenames required {s['normalizationEdits']} character substitutions. See filename_normalization.csv for every original character and position. The owner inventory records actual paths. All three levels use test for mock tests.",
        "","## සිංහල සාරාංශය","",
        f"පාඩම් {s['lessonIdentities']:,}ක්, පාඨමාලා {s['courses']}ක් සහ කොටස් {s['sections']}ක් තහවුරු විය. පැරණි වීඩියෝ {s['historicalVideos']:,} සඳහාම ජපන් නාම යෝජනා තිබේ. Drive හි වීඩියෝ {s['currentVideos']:,}ක් හමු විය. ඒ අතරින් ගොනු {s['safe']:,}ක නම් වෙනස් කිරීමට සැලැස්ම සූදානම්ය. තවදුරටත් පරීක්ෂා කළ යුතු ගොනු ගණන {s['blocked']}කි.",
        "",f"ප්‍රකාශකයාගේ පාඨමාලා පිටපතේ පාඩම් අංකය සහ නම හරියටම ගැළපුණු වීඩියෝ ගණන {s['classificationsVideo'].get('VERIFIED_ORIGINAL',0)}කි. පෙළපොත් අනුව අනුමාන කළ ජපන් නම් මුල් ප්‍රකාශක නාම ලෙස තහවුරු කර නැත. නියැදි පරීක්ෂණ අදාළ වීඩියෝවට පමණක් සාක්ෂි සපයයි. අමතර වියදම ශුන්‍යය. කිසිම දුරස්ථ ගොනුවක නම වෙනස් කර නැත.",
        "", "N2 සවන්දීමේ පාඩම 1450 සඳහා ප්‍රශ්න අංක 4–6 තහවුරු වී නැත. N3 වචන මාලා පාඩම 1705 සඳහා වාර්තා කළ හතරවන ප්‍රශ්නය පෙළපොත සමඟ නොගැළපේ.",
        "","## Held for review / නැවත පරීක්ෂා කළ යුතු ගොනු","",*blocked,
        "","## Five-video pilot / වීඩියෝ පහක නියැදිය","",simple(("Identity","Proposed filename","Classification")),"|---|---|---|",
        *[simple((r["identity"],r["proposedFilename"],r["titleClassification"])) for r in pilot],
        "","## Backup, tests and approval","",
        f"Original filename backup ready: {s['rollbackReady']}. The private backup records names, file IDs, parents and content metadata. SQLite records each intent before PATCH and verifies the resulting file. Recovery only reverses journal-owned operations. Drive permits duplicate sibling names; avoid concurrent manual changes during execution. Each file update uses an ETag precondition. Sibling checks and the update are separate API calls.",
        "",f"Synthetic automated tests: {tests.get('passed','pending')} passed; {tests.get('failed','pending')} failed. Read-only verification: {v.get('checked',0)} checked; {v.get('differences','pending')} differences. Journal and test data are separate.",
        "","මුල් නම් සහ ෆෝල්ඩර තොරතුරු පෞද්ගලික උපස්ථයේ ඇත. අනුමැතියෙන් පසු පළමුව වීඩියෝ පහේ නම් වෙනස් කර ඒවා තහවුරු කරන්න. පහත විධාන ව්‍යාපෘතියේ මූලයෙන් PowerShell තුළ ක්‍රියාත්මක කළ හැකිය.",
        "","## PowerShell commands after separate approval","","Run from C:\\Projects\\Never Lost Japan. Approve the recorded digest for the intended scope. Read-only verification exits nonzero on a difference.","","~~~powershell",commands,"~~~","",
        "For individual rollback append --identity N1/grammar/… with the exact identity from the CSV. For batch rollback append --batch BATCH_ID from status. Omit --execute to preview. Resume an interrupted batch with resume --batch BATCH_ID --execute --approved-plan $approved. Keep the private folder and journal together.",""]
    save(out/"LV02B8_DRIVE_RENAME_REPORT.md","\n".join(lines).encode())
    checksums(out)

def command_text(checksum):
    return "\n".join([r"$tool = '.\tools\content-manager\drive-rename\rename.py'",f"$approved = '{checksum}'",
        "python $tool pilot --execute --approved-plan $approved","python $tool verify --scope pilot",
        "python $tool execute --execute --approved-plan $approved","python $tool verify --scope all",
        "python $tool rollback --execute --approved-plan $approved","python $tool verify --scope original"])

