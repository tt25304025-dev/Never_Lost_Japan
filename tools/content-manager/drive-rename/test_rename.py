"""Only in-memory synthetic Drive objects and temporary journal files."""
import contextlib
import copy
import io
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

import rename
from catalogue import BACKUP, PLAN, blob, digest, filename, plan_rows, save
from drive_api import Drive, FOLDER, SafetyError, Transient
from execution import Journal, approved_plan, run_one
from outputs import choose_pilot

def folder(fid,name,parent,path):
    return {"id":fid,"name":name,"parents":[parent],"folderPath":path,"mimeType":FOLDER}

def record(level="N1",course="grammar",num=7,fid="video"):
    title="第１課　読む"
    return {"level":level,"courseSlug":course,"sourceLessonId":num,"identity":f"{level}/{course}/{num}",
            "historicalId":fid,"historicalVideoFilename":f"{num}.mp4","titleClassification":"INFERRED_EDITORIAL",
            "classificationBasis":"fixture","selectedDisplayTitleJa":title,"existingTitleJa":None,
            "proposedFilename":filename(num,title)[0]}

class Fake:
    def __init__(self):
        self.r=record()
        self.f={"id":"video","name":"7.mp4","parents":["course"],"folderPath":"N1/grammar","mimeType":"video/mp4",
                "canRename":True,"md5Checksum":"sum","sha256Checksum":"sha","size":"12","version":"3","trashed":False}
        self.entries=[folder("level","N1","root",""),folder("course","grammar","level","N1"),self.f]
        self.inv={"complete":True,"entries":self.entries,"root":"root","observedAt":"fixture"}
        self.mode=None
        self.patches=0
    def children(self,parent):
        return [dict(f) for f in self.entries if f["parents"]==[parent]]
    names=children
    def guard(self,fid):
        return {**self.f,"etag":"etag"+self.f["version"]}
    def patch_name(self,fid,name,etag):
        if self.mode=="rate":
            self.mode=None
            raise Transient("429")
        if self.mode=="race":
            raise SafetyError("HTTP 412")
        if etag!="etag"+self.f["version"]:
            raise SafetyError("ETag mismatch")
        self.patches+=1
        self.f.update(name=name,version=str(int(self.f["version"])+1))
        mode,self.mode=self.mode,None
        if mode=="timeout":
            raise Transient("timeout after commit")
        if mode=="interrupt":
            raise KeyboardInterrupt()
        return {"id":fid,"title":name,"version":self.f["version"]}

class Suite(unittest.TestCase):
    def setUp(self):
        self.d=Fake()
        self.records=[self.d.r]
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.out=Path(self.tmp.name)
        self.j=Journal(self.out/"j.db")
        self.row=copy.deepcopy(self.rows()[0][0])
    def rows(self):
        return plan_rows(self.records,self.d.inv)
    def runrow(self,direction="apply"):
        return run_one(self.d,self.j,"plan","batch",self.row,direction,sleep=lambda _:None)
    def test_identity(self):
        self.assertEqual(self.row["matchStatus"],"safe")
        self.assertTrue(self.row["compositeMatch"])
    def test_id_across_folders(self):
        self.records.append(record(course="test",fid="video2"))
        self.d.entries.extend([folder("c2","mock-test","level","N1"),{**self.d.f,"id":"video2","parents":["c2"],"folderPath":"N1/mock-test"}])
        self.assertEqual([r["matchStatus"] for r in self.rows()[0]],["safe","safe"])
    def test_ambiguous_alias(self):
        self.records[0]=record(course="test")
        self.d.entries.extend([folder("ca","test","level","N1"),folder("cb","mock-test","level","N1")])
        self.assertIn("ambiguous_or_missing_folder",self.rows()[0][0]["issues"])
    def test_unicode(self):
        self.assertEqual(filename(33,"#01　～もの①"),("33 - #01　～もの①.mp4",[]))
    def test_invalid_characters(self):
        name,changes=filename(33,'<a>:"/\\|?*\t')
        self.assertEqual(len(changes),10)
        self.assertEqual(name,"33 - ＜a＞：＂／＼｜？＊＿.mp4")
    def test_length(self):
        with self.assertRaises(SafetyError):
            filename(2,"日"*100)
    def test_missing(self):
        self.d.entries.pop()
        self.assertEqual(self.rows()[0][0]["issues"],["missing"])
    def test_replacement_id(self):
        self.d.f["id"]="replacement"
        rows,extra,_=self.rows()
        self.assertIn("historical_id_mismatch",rows[0]["issues"])
        self.assertEqual(len(extra),1)
    def test_wrong_parent(self):
        self.d.f["parents"]=["other"]
        self.assertFalse(self.rows()[0][0]["compositeMatch"])
    def test_duplicate(self):
        self.d.entries.append({**self.d.f,"id":"dup","name":self.d.r["proposedFilename"]})
        row=self.rows()[0][0]
        self.assertIn("duplicate",row["issues"])
        self.assertIn("filename_conflict",row["issues"])
    def test_already_renamed(self):
        self.d.f["name"]=self.d.r["proposedFilename"]
        self.assertEqual(self.rows()[0][0]["matchStatus"],"already_renamed")
    def test_missing_permission(self):
        for permission in (False,None):
            self.d.f["canRename"]=permission
            self.assertEqual(self.rows()[0][0]["matchStatus"],"blocked")
    def test_partial_sample(self):
        self.d.r["sampleVerification"]={"reviewStatus":"partial_or_conflicting"}
        self.assertIn("content_review_required",self.rows()[0][0]["issues"])
    def test_timeout_after_commit(self):
        self.d.mode="timeout"
        self.assertEqual(self.runrow(),"reconciled")
        self.assertEqual(self.d.patches,1)
    def test_rate_limit(self):
        self.d.mode="rate"
        self.assertEqual(self.runrow(),"applied")
        self.assertEqual(self.d.patches,1)
    def test_interrupted_batch(self):
        bid=self.j.batch("plan","apply","pilot",[self.row])
        self.d.mode="interrupt"
        with self.assertRaises(KeyboardInterrupt):
            run_one(self.d,self.j,"plan",bid,self.row,"apply")
        restarted=Journal(self.out/"j.db")
        self.assertEqual(restarted.lookup(bid)[4],{self.row["identity"]})
        self.assertEqual(run_one(self.d,restarted,"plan",bid,self.row,"apply"),"reconciled")
        self.assertEqual(self.d.patches,1)
    def test_interrupted_rollback(self):
        self.runrow()
        self.d.mode="interrupt"
        with self.assertRaises(KeyboardInterrupt):
            self.runrow("rollback")
        self.assertEqual(self.runrow("rollback"),"reconciled")
    def test_rollback_integrity(self):
        original=dict(self.d.f)
        self.runrow()
        self.runrow("rollback")
        self.assertEqual(self.runrow("rollback"),"already_rolled_back")
        self.assertEqual(self.d.f,{**original,"version":"5"})
    def test_repeated_execution(self):
        self.runrow()
        self.assertEqual(self.runrow(),"already_applied")
        self.assertEqual(self.d.patches,1)
    def test_external_change(self):
        self.d.f["name"]="other.mp4"
        with self.assertRaises(SafetyError):
            self.runrow()
        self.assertEqual(self.d.patches,0)
    def test_changed_content(self):
        self.d.f["md5Checksum"]="other"
        with self.assertRaises(SafetyError):
            self.runrow()
    def test_guard_race(self):
        self.d.mode="race"
        with self.assertRaises(SafetyError):
            self.runrow()
        self.assertEqual(self.d.patches,0)
    def test_rollback_unowned(self):
        with self.assertRaises(SafetyError):
            self.runrow("rollback")
    def test_rollback_external_edit(self):
        self.runrow()
        self.d.f["version"]="21"
        with self.assertRaises(SafetyError):
            self.runrow("rollback")
    def test_rollback_collision(self):
        self.runrow()
        self.d.entries.append({**self.d.f,"id":"other","name":"7.MP4"})
        with self.assertRaises(SafetyError):
            self.runrow("rollback")
    def test_hash_and_backup(self):
        save(self.out/BACKUP,{})
        save(self.out/"drive_inventory.private.json",{})
        plan={"backupSha256":digest(blob({})),"inventorySha256":digest(blob({})),"rows":[self.row]}
        save(self.out/PLAN,plan)
        with self.assertRaises(SafetyError):
            approved_plan(self.out,"wrong",True)
        checksum=digest(blob(plan))
        approved_plan(self.out,checksum,True)
        save(self.out/BACKUP,{"bad":True})
        with self.assertRaises(SafetyError):
            approved_plan(self.out,checksum,True)
    def test_get_retries(self):
        api=Drive()
        err=urllib.error.HTTPError("https://www.googleapis.com",429,"rate",{},io.BytesIO(b"{}"))
        with patch.object(api,"headers",return_value={}), patch("drive_api.time.sleep") as sleep, \
             patch("urllib.request.urlopen",side_effect=[err,io.BytesIO(b'{"id":"x"}')]):
            self.assertEqual(api.get("x")["id"],"x")
            sleep.assert_called_once_with(1)
    def test_patch_shape(self):
        api=Drive()
        with patch.object(api,"headers",return_value={}), patch("urllib.request.urlopen",return_value=io.BytesIO(b"{}")) as send:
            api.patch_name("file","日本.mp4","etag3")
            req=send.call_args.args[0]
            import json
            self.assertEqual((req.method,json.loads(req.data),req.headers["If-match"]),("PATCH",{"title":"日本.mp4"},"etag3"))
    def test_cli_default_dry(self):
        save(self.out/"drive_inventory.private.json",self.d.inv)
        save(self.out/BACKUP,{})
        save(self.out/PLAN,{"inventorySha256":digest(blob(self.d.inv)),"backupSha256":digest(blob({})),
                           "root":"root","folders":self.d.entries[:2],"pilot":[],"rows":[self.row]})
        with patch.object(rename,"OUT",self.out),patch.object(rename,"current",return_value=self.d.inv),contextlib.redirect_stdout(io.StringIO()):
            rename.main([])
            self.assertEqual(rename.read(self.out/"verification.json")["differences"],0)
        self.assertEqual(self.d.patches,0)

if __name__=="__main__":
    unittest.main()

