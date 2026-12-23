import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import media_integration as media


class MediaIntegrationTests(unittest.TestCase):
    def test_checksums_are_deterministic_and_order_independent(self):
        rows = [
            {"resource_id": "b", "resource_type": "video", "private_storage_reference": {"file_id": "two", "folder": "f"}},
            {"resource_id": "a", "resource_type": "video", "private_storage_reference": {"file_id": "one", "folder": "f"}},
            {"resource_id": "c", "resource_type": "pdf", "private_storage_reference": {"sha256": "abc"}},
        ]
        self.assertEqual(media.video_checksum(rows), media.video_checksum(list(reversed(rows))))
        self.assertEqual(media.pdf_checksum(rows), media.pdf_checksum(list(reversed(rows))))

    def test_apply_requires_explicit_approval(self):
        args = media.build_parser().parse_args(["apply"])
        self.assertFalse(args.approve_write)

    def test_default_command_is_dry_run(self):
        args = media.build_parser().parse_args([])
        self.assertEqual(args.command, "dry-run")

    def test_status_reads_saved_progress_without_writing_catalogue(self):
        with tempfile.TemporaryDirectory() as folder:
            state = Path(folder)
            (state / "progress.json").write_text(json.dumps({"checked": 3}), encoding="utf-8")
            (state / "journal.json").write_text(json.dumps({"status": "complete"}), encoding="utf-8")
            with mock.patch.object(media, "STATE", state):
                result = media.run_status(media.build_parser().parse_args(["status"]))
            self.assertEqual(result["progress"]["checked"], 3)
            self.assertEqual(result["journal"]["status"], "complete")


if __name__ == "__main__":
    unittest.main()
