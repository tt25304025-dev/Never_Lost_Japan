from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from catalogue import BACKUP, save
from drive_api import SafetyError
from execution import Journal
from pilot_refresh import refresh, apply_refreshed
from test_workflow import Collection
from catalogue import plan_rows


class RefreshedPilot(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.out = Path(directory.name)
        (self.out / "LV02B9_pilot").mkdir()
        self.drive = Collection()
        self.drive.root = lambda: "root"
        self.drive.children = lambda parent, name: [f for f in self.drive.names(parent) if f["name"] == name]
        self.drive.observe_rename_metadata = lambda fid: {
            **deepcopy(self.drive.files[fid]), "headRevisionId": "rev", "ownedByMe": True,
            "acl": [{"role": "owner"}], "capabilities": {"canRename": True}}
        inv = self.drive.snapshot()
        self.rows = plan_rows(self.drive.records, inv)[0][:5]
        self.keys = [r["identity"] for r in self.rows]
        self.plan = {"root": "root", "folders": inv["entries"][:2], "pilot": self.keys}
        self.journal = Journal(self.out / "test.sqlite3")
        save(self.out / BACKUP, {"records": self.rows})
        save(self.out / "LV02B9_pilot" / "before.private.json",
             {"files": {r["identity"]: self.drive.observe_rename_metadata(r["fileId"]) for r in self.rows}})
        self.file = self.drive.files[self.rows[0]["fileId"]]

    def check(self):
        return refresh(self.drive, self.journal, "hash", self.plan, self.rows, self.out)

    def test_version_and_thumbnail_only(self):
        self.file.update(version="6", hasThumbnail=True)
        baseline = self.check()
        self.assertEqual(baseline[self.keys[0]]["version"], "6")
        batch = apply_refreshed(self.drive, self.journal, "hash", self.rows, baseline, self.out)
        self.assertTrue(self.journal.finished(batch))
        self.assertEqual(self.file["name"], self.rows[0]["proposedFilename"])
        self.assertEqual(self.rows[0]["snapshot"]["version"], "3")
        self.assertEqual(self.drive.files["file12"]["name"], "12.mp4")

    def test_reject_content_identity_name_or_folder_change(self):
        for key, value in (("md5Checksum", "changed"), ("id", "other"), ("size", "13"),
                           ("name", "wrong.mp4"), ("parents", ["other"])):
            with self.subTest(key=key), patch.dict(self.file, {key: value}):
                with self.assertRaises(SafetyError):
                    self.check()

    def test_reject_acl_revision_or_rename_capability_change(self):
        observe = self.drive.observe_rename_metadata
        for field, value in (("acl", [{"role": "reader"}]), ("headRevisionId", "new"),
                             ("capabilities", {"canRename": False})):
            with self.subTest(field=field), patch.object(self.drive, "observe_rename_metadata",
                                                        side_effect=lambda fid: {**observe(fid), field: value}):
                with self.assertRaises(SafetyError):
                    self.check()

    def test_reverses_earlier_rename_when_later_write_fails(self):
        self.file["version"] = "6"
        baseline = self.check()
        write = self.drive.patch_name

        def fail_second(fid, name, etag):
            if fid == self.rows[1]["fileId"]:
                raise SafetyError("simulated write failure")
            return write(fid, name, etag)

        with patch.object(self.drive, "patch_name", side_effect=fail_second), self.assertRaises(SafetyError):
            apply_refreshed(self.drive, self.journal, "hash", self.rows, baseline, self.out)
        self.assertEqual(self.file["name"], self.rows[0]["originalFilename"])
        self.assertEqual(self.journal.state("hash", self.keys[0])[0], "rolled_back")
