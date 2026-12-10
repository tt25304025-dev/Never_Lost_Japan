import contextlib
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import rename
from catalogue import BACKUP, PLAN, blob, digest, plan_rows, read, save
from drive_api import SafetyError
from execution import Journal
from outputs import choose_pilot
from test_rename import Fake, record

class Collection:
    def __init__(self):
        self.drive=Fake()
        self.files={}
        self.records=[]
        self.entries=self.drive.entries[:2]
        for num in range(7,13):
            fid=f"file{num}"
            rec=record(num=num,fid=fid)
            self.records.append(rec)
            f={**self.drive.f,"id":fid,"name":f"{num}.mp4"}
            self.files[fid]=f
            self.entries.append(f)
    def snapshot(self):
        import copy
        return copy.deepcopy({**self.drive.inv,"entries":self.entries})
    def names(self,parent):
        return [f.copy() for f in self.entries if parent in f["parents"]]
    def guard(self,fid):
        f=self.files[fid]
        return {**f,"etag":"guard"+f["version"]}
    def patch_name(self,fid,name,etag):
        f=self.files[fid]
        if etag!="guard"+f["version"]:
            raise SafetyError("Precondition failed")
        f.update(name=name,version=str(int(f["version"])+1))
        return {"id":fid,"version":f["version"],"title":name}

class Workflow(unittest.TestCase):
    def test_operational_commands(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.ExitStack() as stack:
            out=Path(tmp)
            drive=Collection()
            inv=drive.snapshot()
            rows,_,_=plan_rows(drive.records,inv)
            pilot=choose_pilot(rows)
            backup={"records":rows}
            plan={"rows":rows,"pilot":pilot,"root":inv["root"],"folders":inv["entries"][:2],
                  "backupSha256":digest(blob(backup)),"inventorySha256":digest(blob(inv)),"sources":{}}
            save(out/PLAN,plan)
            save(out/BACKUP,backup)
            save(out/"drive_inventory.private.json",inv)
            opts=["--execute","--approved-plan",digest(blob(plan))]
            stack.enter_context(patch.object(rename,"OUT",out))
            stack.enter_context(patch.object(rename,"Drive",return_value=drive))
            stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
            run=rename.main
            run(["pilot"])
            journal=Journal(out/"execution.private.sqlite3")
            with journal.connection() as db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM batches").fetchone()[0],0)
            with self.assertRaises(SafetyError):
                run(["pilot","--execute"])
            run(["pilot","--workers","3",*opts])
            pilot_id=journal.lookup(None)[0]
            run(["verify","--scope","pilot"])
            self.assertEqual(read(out/"verification.json")["checked"],5)
            run(["execute",*opts])
            bulk_id=journal.lookup(None)[0]
            self.assertEqual(len(journal.applied_members(bulk_id)),1)
            self.assertEqual(journal.lookup(bulk_id)[4],{r["identity"] for r in rows}-set(pilot))
            run(["verify","--scope","all"])
            run(["rollback","--batch",bulk_id,*opts])
            self.assertEqual(sum(" - " in f["name"] for f in drive.files.values()),5)
            run(["resume","--batch",bulk_id,*opts])
            self.assertEqual(sum(" - " in f["name"] for f in drive.files.values()),5)
            run(["rollback","--identity",pilot[0],*opts])
            self.assertEqual(sum(" - " in f["name"] for f in drive.files.values()),4)
            run(["rollback","--batch",pilot_id,*opts])
            run(["rollback",*opts])
            run(["verify","--scope","original"])
            self.assertEqual(read(out/"verification.json")["differences"],0)
            run(["status"])

