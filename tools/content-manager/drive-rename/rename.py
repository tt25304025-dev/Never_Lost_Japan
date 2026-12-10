"""NeverLost Drive rename operator. Default action is a metadata-only dry run."""
import argparse
import re
import sqlite3
import contextlib
import sys
from datetime import datetime,timezone

from catalogue import *
from drive_api import Drive
from execution import Journal, approved_plan, exclusive, run_batch
from outputs import build, checksums, report
from pilot_refresh import apply_refreshed, refresh

def timestamp():
    return datetime.now(timezone.utc).isoformat()

def current(client):
    inv=client.snapshot()
    inv["observedAt"]=timestamp()
    return inv

def can_rebuild(journal):
    with journal.connection() as db:
        require(not db.execute("SELECT 1 FROM batches LIMIT 1").fetchone(),
                "Existing execution history: keep the original plan and backup for resume or rollback")

def verify_snapshot(plan,inv,journal,checksum,scope,preflight=False):
    require(plan["root"]==inv["root"],"Incorrect account or video root")
    files={f["id"]:f for f in inv["entries"]}
    paths=collections.defaultdict(list)
    siblings=collections.defaultdict(list)
    nums=collections.defaultdict(list)
    for f in files.values():
        if f["mimeType"]==FOLDER:
            paths[f["folderPath"],f["name"]].append(f["id"])
        for parent in f["parents"]:
            siblings[parent,folded(f["name"])].append(f["id"])
            m=re.fullmatch(r"([0-9]+)(?: - .+)?\.mp4",f["name"],re.I)
            if m:
                nums[parent,int(m[1])].append(f["id"])
    differences=[]
    for f in plan["folders"]:
        if paths[f["folderPath"],f["name"]]!=[f["id"]] or files.get(f["id"],{}).get("parents")!=f["parents"]:
            differences.append({"folder":f["folderPath"]+"/"+f["name"],"issue":"folder changed"})
    checked=0
    with journal.connection() as db:
        states={k:(phase,version) for k,phase,version in db.execute("SELECT identity,phase,version FROM state WHERE plan=?",(checksum,))}
    for r in plan["rows"]:
        if not r["fileId"] or (scope=="pilot" and r["identity"] not in plan["pilot"]):
            continue
        checked+=1
        f=files.get(r["fileId"])
        if not f:
            differences.append({"identity":r["identity"],"issue":"missing"})
            continue
        snap=r["snapshot"]
        reasons=[k for k in ("parents","folderPath","size","mimeType","md5Checksum","sha256Checksum") if snap.get(k)!=f.get(k)]
        name=r["originalFilename"]
        state,version=states.get(r["identity"],("untouched",str(snap.get("version"))))
        allowed={(name,version)}
        if preflight:
            if state in ("applied","undoing"):
                allowed={(r["proposedFilename"],version)}
            if state in ("applying","undoing"):
                desired=r["proposedFilename"] if state=="applying" else name
                allowed.add((desired,str(int(version)+1)))
            if (f["name"],str(f.get("version"))) not in allowed:
                reasons.append("name/version")
        else:
            if scope in ("all","pilot") and r["matchStatus"]=="safe":
                name=r["proposedFilename"]
            if f["name"]!=name:
                reasons.append("name")
        if r["matchStatus"]=="safe":
            if f.get("canRename") is not True:
                reasons.append("permission")
            if len(nums[r["originalParent"],r["sourceLessonId"]])!=1:
                reasons.append("duplicate numeric identity")
            for target in [r["originalFilename"],r["proposedFilename"]]:
                if any(i!=r["fileId"] for i in siblings[r["originalParent"],folded(target)]):
                    reasons.append("filename conflict")
        if reasons:
            differences.append({"identity":r["identity"],"issue":", ".join(reasons)})
    return {"scope":scope,"checked":checked,"differences":len(differences),"details":differences,"observedAt":inv["observedAt"]}

def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command",nargs="?",default="dry-run",choices="inventory validate plan dry-run pilot execute verify rollback resume status".split())
    parser.add_argument("--execute",action="store_true")
    parser.add_argument("--approved-plan")
    parser.add_argument("--refresh-pilot", action="store_true",
                        help="Revalidate five pilot versions against the saved owner and permission baseline")
    parser.add_argument("--scope",choices=("pilot","all","original"),default="all")
    parser.add_argument("--identity")
    parser.add_argument("--batch")
    parser.add_argument("--workers",type=int,choices=range(1,9),default=1)
    parser.add_argument("--rate",type=float,default=7)
    args=parser.parse_args(argv)
    cmd=args.command
    if args.refresh_pilot and cmd != "pilot":
        parser.error("--refresh-pilot applies only to pilot")
    if args.execute and cmd not in ("pilot","execute","rollback","resume"):
        parser.error("--execute applies only to pilot, execute, rollback or resume")
    if args.identity and cmd!="rollback" or args.batch and cmd not in ("resume","rollback"):
        parser.error("Selection flags apply only to their rollback or resume commands")
    if cmd=="status":
        path=OUT/"execution.private.sqlite3"
        with contextlib.closing(sqlite3.connect(path.as_uri()+"?mode=ro",uri=True,timeout=3)) as db:
            for table,query in (("batches","SELECT id,direction,scope FROM batches ORDER BY rowid"),("states","SELECT phase,count(*) FROM state GROUP BY phase"),("recent","SELECT ts,identity,phase,detail FROM events ORDER BY seq DESC LIMIT 5")):
                print(table,list(db.execute(query)))
        return
    client=Drive(args.rate,progress=lambda message:print(message,flush=True))
    with exclusive(OUT):
        journal=Journal(OUT/"execution.private.sqlite3")
        if cmd=="validate":
            print(json.dumps(catalogue()[1],indent=2))
            return
        if cmd=="inventory":
            can_rebuild(journal)
            inv=current(client)
            connector=OUT/"connector/listing.private.json"
            if connector.exists():
                require(inv["root"]==read(connector)["root"],"Owner-account root differs from browser-verified root")
            save(OUT/"drive_inventory.private.json",inv)
            print(f"{len(inv['entries'])} entries inventoried")
            return
        if cmd=="plan":
            can_rebuild(journal)
            result=build()
            report(OUT)
            print(json.dumps({k:result[k] for k in ("safe","blocked","planSha256")}))
            return
        checksum,plan=approved_plan(OUT,args.approved_plan,args.execute)
        safe=[r for r in plan["rows"] if r["matchStatus"]=="safe"]
        with journal.connection() as db:
            applied={identity for identity, in db.execute(
                "SELECT identity FROM state WHERE plan=? AND phase='applied'",(checksum,))}
        remaining=[r for r in safe if r["identity"] not in applied]
        if cmd=="verify" or cmd=="dry-run":
            scope=args.scope if cmd=="verify" else "original"
            live=current(client)
            result=verify_snapshot(plan,live,journal,checksum,scope,preflight=cmd=="dry-run")
            if scope!="pilot":
                saved=read(OUT/"drive_inventory.private.json")
                expected_ids={f["id"] for f in saved["entries"]}
                current_ids={f["id"] for f in live["entries"]}
                result["newItemsSinceInventory"]=len(current_ids-expected_ids)
                result["missingItemsSinceInventory"]=len(expected_ids-current_ids)
                for fid in sorted(current_ids-expected_ids):
                    result["details"].append({"fileId":fid,"issue":"new item since inventory"})
                noted={r["fileId"] for r in plan["rows"] if r["fileId"]}
                for fid in sorted(expected_ids-current_ids-noted):
                    result["details"].append({"fileId":fid,"issue":"missing item since inventory"})
                result["differences"]=len(result["details"])
            result["operation"]=cmd
            result["planSha256"]=checksum
            if cmd=="dry-run":
                result["alreadyApplied"]=len(safe)-len(remaining)
                result["remainingCandidates"]=len(remaining)
            save(OUT/"verification.json",result)
            checksums(OUT)
            print(f"{result['checked']} checked, {result['differences']} differences")
            if cmd=="dry-run":
                print(f"{result['alreadyApplied']} already applied, {result['remainingCandidates']} remaining candidates")
            require(not result["differences"],"See verification.json")
            return
        rows=safe
        direction="rollback" if cmd=="rollback" else "apply"
        scope=cmd
        bid=None
        if cmd=="resume":
            bid,bound,direction,scope,keys=journal.lookup(args.batch)
            require(checksum==bound,"Batch belongs to another plan")
            if journal.finished(bid):
                print(f"Batch {bid} already completed")
                return
            keys-=journal.superseded(bid)
            rows=[r for r in safe if r["identity"] in keys]
        if cmd=="pilot":
            rows=[r for r in safe if r["identity"] in plan["pilot"]]
            require(len(rows)==5,"Five eligible pilot rows required")
        if cmd=="rollback":
            if args.batch:
                _,bound,action,_,keys=journal.lookup(args.batch)
                require(bound==checksum and action=="apply","Select a forward batch of this plan")
                keys &= journal.applied_members(args.batch)
                rows=[r for r in rows if r["identity"] in keys]
            if args.identity:
                rows=[r for r in rows if r["identity"]==args.identity]
                require(rows,"Unknown or ineligible rollback identity")
            with journal.connection() as db:
                owned={r[0] for r in db.execute("SELECT identity FROM state WHERE plan=? AND phase!='rolled_back'",(checksum,))}
            rows=[r for r in rows if r["identity"] in owned]
        if not rows:
            print("No eligible rows for this operation")
            return
        require(all(digest((RECOVERY/p).read_bytes())==sha for p,sha in plan["sources"].items()),"Source catalogue changed")
        if args.refresh_pilot:
            baseline = refresh(client, journal, checksum, plan, rows, OUT)
            if not args.execute:
                print(f"Dry run: verified {len(rows)} pilot baselines against original owner metadata")
                return
            batch = apply_refreshed(client, journal, checksum, rows, baseline, OUT)
            print(f"Pilot {batch}: renamed and verified {len(rows)} files")
            return
        print(f"Preflight: checking live Drive inventory for {len(rows)} batch rows",flush=True)
        fresh=current(client)
        # Rollback and resume must still work when an unrelated row has drifted.
        selected={r["identity"] for r in rows}
        subset={**plan,"rows":[r for r in plan["rows"] if r["identity"] in selected]}
        check=verify_snapshot(subset,fresh,journal,checksum,"original",preflight=True)
        if check["differences"]:
            save(OUT/"stale_plan.private.json",check)
            raise SafetyError("Preflight found stale metadata; see stale_plan.private.json")
        print(f"Preflight: {check['checked']} rows checked, zero differences",flush=True)
        if cmd=="resume" and direction=="apply":
            rows=[r for r in rows if r["identity"] not in applied]
        if cmd=="execute":
            # Keep already-applied rows in preflight, but out of the new batch.
            rows=remaining
            if not rows:
                print("All eligible rows already applied and verified")
                return
        if not args.execute:
            print(f"Dry run: {direction}, {len(rows)} eligible, plan {checksum}")
            return
        bid=bid or journal.batch(checksum,direction,scope,rows)
        print(f"Batch {bid}, {direction}, {len(rows)} rows",flush=True)
        run_batch(client,journal,checksum,bid,rows,direction,args.workers)

if __name__=="__main__":
    try:
        main()
    except (SafetyError,OSError,ValueError) as err:
        print(str(err),file=sys.stderr)
        sys.exit(2)

