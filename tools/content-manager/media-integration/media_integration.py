#!/usr/bin/env python3
"""Deterministic media integration CLI. Defaults to read-only comparison."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
RECOVERY = ROOT / "NeverLost_Recovery"
CATALOGUE = RECOVERY / "LV02D_UNIFIED_RESOURCE_CATALOGUE" / "unified_resource_catalogue.private.json"
INVENTORY = RECOVERY / "LV02B8_DRIVE_RENAME" / "drive_inventory.private.json"
VERIFICATION = RECOVERY / "LV02B8_DRIVE_RENAME" / "verification.json"
PDFS = RECOVERY / "LV02C_PDF_CATALOGUE" / "master_pdf_catalogue.json"
STATE = RECOVERY / "media-integration"
COMMANDS = ("inventory", "validate", "plan", "dry-run", "pilot", "apply", "verify", "status", "resume", "rollback")


class IntegrationError(RuntimeError):
    pass


def emit(message: str) -> None:
    print(message, flush=True)


def md5(value: str) -> str:
    return hashlib.md5(value.encode("utf-8")).hexdigest()


def read_json(path: Path):
    if not path.is_file():
        raise IntegrationError(f"Missing required file: {path}")
    return json.loads(path.read_text(encoding="utf-8-sig"))


WRITE_LOCK = threading.Lock()


def write_json(path: Path, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    data = (json.dumps(payload, ensure_ascii=False, indent=2, sort_keys=True) + "\n").encode("utf-8")
    with WRITE_LOCK:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
            temp = handle.name
        for attempt in range(8):
            try:
                os.replace(temp, path)
                return
            except PermissionError:
                if attempt == 7:
                    os.unlink(temp)
                    raise
                time.sleep(0.05 * (attempt + 1))


def load_state(name: str, default):
    path = STATE / name
    if not path.is_file():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def save_state(name: str, payload) -> None:
    write_json(STATE / name, payload)


def video_checksum(rows) -> str:
    videos = sorted((row for row in rows if row["resource_type"] == "video"), key=lambda row: row["resource_id"])
    parts = []
    for row in videos:
        ref = row.get("private_storage_reference") or {}
        parts.append(f"{row['resource_id']}:{md5(ref.get('file_id') or '')}:{md5(ref.get('folder') or '')}")
    return md5(",".join(parts))


def pdf_checksum(rows) -> str:
    pdfs = sorted((row for row in rows if row["resource_type"] == "pdf"), key=lambda row: row["resource_id"])
    return md5(",".join(f"{row['resource_id']}:{(row.get('private_storage_reference') or {}).get('sha256') or ''}" for row in pdfs))


class Progress:
    def __init__(self, total: int, label: str):
        self.total = total
        self.label = label
        self.checked = 0
        self.connected = 0
        self.needed = 0
        self.missing = 0
        self.failed = 0
        self.started = time.monotonic()
        self.render()

    def render(self) -> None:
        elapsed = max(time.monotonic() - self.started, 0.001)
        speed = self.checked / elapsed
        remaining = max(self.total - self.checked, 0)
        eta = remaining / speed if speed else 0
        percent = (self.checked / self.total * 100) if self.total else 100
        emit(
            f"{self.label} total={self.total} checked={self.checked} already_connected={self.connected} "
            f"new_mappings={self.needed} missing={self.missing} failed={self.failed} remaining={remaining} "
            f"percent={percent:.1f} speed={speed:.1f}/s eta={eta:.1f}s"
        )
        save_state("progress.json", {
            "label": self.label,
            "total": self.total,
            "checked": self.checked,
            "alreadyConnected": self.connected,
            "newMappingsRequired": self.needed,
            "missing": self.missing,
            "failed": self.failed,
            "remaining": remaining,
            "percent": round(percent, 1),
            "speedPerSecond": round(speed, 1),
            "etaSeconds": round(eta, 1),
            "updatedAt": time.time(),
        })

    def step(self, *, connected=False, needed=False, missing=False, failed=False) -> None:
        self.checked += 1
        self.connected += int(connected)
        self.needed += int(needed)
        self.missing += int(missing)
        self.failed += int(failed)
        if self.checked == self.total or self.checked % 100 == 0:
            self.render()


def journal(command: str, status: str, details: dict) -> None:
    current = load_state("journal.json", {"entries": []})
    current["command"] = command
    current["status"] = status
    current["details"] = details
    current["updatedAt"] = time.time()
    current.setdefault("entries", []).append({"command": command, "status": status, "at": time.time()})
    save_state("journal.json", current)


def catalogue_rows():
    rows = read_json(CATALOGUE)
    if not isinstance(rows, list):
        raise IntegrationError("Catalogue must be a list")
    return rows


def inventory_ids():
    inventory = read_json(INVENTORY)
    return {entry["id"] for entry in inventory.get("entries", []) if entry.get("id") and not entry.get("trashed")}


def observation():
    return load_state("hosted-observation.json", {})


def classify(rows, observed, progress: Progress | None = None):
    ids = [row.get("resource_id") for row in rows]
    codes = [row.get("public_resource_code") for row in rows]
    duplicate_ids = len(ids) - len(set(ids))
    duplicate_codes = len(codes) - len(set(codes))
    video_ids = []
    pdf_hashes = []
    known = inventory_ids()
    connected_videos = observed.get("videoMappingChecksum") == video_checksum(rows)
    connected_pdfs = observed.get("pdfMappingChecksum") == pdf_checksum(rows)
    actions = []
    for row in sorted(rows, key=lambda item: item["resource_id"]):
        kind = row.get("resource_type")
        ref = row.get("private_storage_reference") or {}
        missing = False
        failed = False
        needed = False
        connected = False
        if kind == "video":
            file_id = ref.get("file_id")
            video_ids.append(file_id)
            if not file_id or not row.get("resource_id"):
                missing = True
            elif file_id not in known:
                missing = True
            elif connected_videos:
                connected = True
            else:
                needed = True
            actions.append({
                "resource_id": row["resource_id"],
                "public_resource_code": row["public_resource_code"],
                "resource_type": "video",
                "action": "missing" if missing else "skip" if connected else "map",
                "preserve": {
                    "teaching_order": row.get("teaching_order"),
                    "review_status": row.get("review_status"),
                    "distribution_rights_status": row.get("distribution_rights_status"),
                    "is_published": False,
                    "download_allowed": False,
                },
            })
        elif kind == "pdf":
            digest = ref.get("sha256")
            pdf_hashes.append(digest)
            if not digest:
                missing = True
            elif connected_pdfs:
                connected = True
            else:
                needed = True
            actions.append({
                "resource_id": row["resource_id"],
                "public_resource_code": row["public_resource_code"],
                "resource_type": "pdf",
                "action": "missing" if missing else "skip" if connected else "map",
                "sha256": digest,
                "provider": observed.get("pdfProvider", "local_filesystem"),
            })
        else:
            failed = True
        if progress:
            progress.step(connected=connected, needed=needed, missing=missing, failed=failed)
    duplicate_files = len([item for item in video_ids if item]) - len(set(item for item in video_ids if item))
    duplicate_hashes = len([item for item in pdf_hashes if item]) - len(set(item for item in pdf_hashes if item))
    return {
        "actions": actions,
        "duplicateIds": duplicate_ids,
        "duplicateCodes": duplicate_codes,
        "duplicateFileIds": duplicate_files,
        "duplicatePdfHashes": duplicate_hashes,
        "videoChecksum": video_checksum(rows),
        "pdfChecksum": pdf_checksum(rows),
        "videosAlreadyConnected": connected_videos,
        "pdfsAlreadyConnected": connected_pdfs,
    }


def summarize(result) -> dict:
    actions = result["actions"]
    return {
        "total": len(actions),
        "alreadyConnected": sum(1 for item in actions if item["action"] == "skip"),
        "newMappingsRequired": sum(1 for item in actions if item["action"] == "map"),
        "missing": sum(1 for item in actions if item["action"] == "missing"),
        "duplicateIds": result["duplicateIds"],
        "duplicateCodes": result["duplicateCodes"],
        "duplicateFileIds": result["duplicateFileIds"],
        "duplicatePdfHashes": result["duplicatePdfHashes"],
        "videoChecksum": result["videoChecksum"],
        "pdfChecksum": result["pdfChecksum"],
        "videosAlreadyConnected": result["videosAlreadyConnected"],
        "pdfsAlreadyConnected": result["pdfsAlreadyConnected"],
    }


def run_inventory(args) -> dict:
    rows = catalogue_rows()
    inventory = read_json(INVENTORY)
    verification = read_json(VERIFICATION)
    pdfs = read_json(PDFS)
    if args.refresh_drive:
        raise IntegrationError("Drive refresh is disabled by default. Existing inventory evidence is reused.")
    progress = Progress(len(rows), "inventory")
    observed = observation()
    result = classify(rows, observed, progress)
    summary = summarize(result)
    summary.update({
        "catalogueVideos": sum(1 for row in rows if row["resource_type"] == "video"),
        "cataloguePdfs": sum(1 for row in rows if row["resource_type"] == "pdf"),
        "inventoryEntries": len(inventory.get("entries", [])),
        "inventoryComplete": bool(inventory.get("complete")),
        "previousVerificationChecked": verification.get("checked"),
        "previousVerificationDifferences": verification.get("differences"),
        "pdfCatalogueRecords": len(pdfs) if isinstance(pdfs, list) else 0,
        "driveCalls": 0,
        "hostedObservation": {
            "videoMappingChecksum": observed.get("videoMappingChecksum"),
            "pdfMappingChecksum": observed.get("pdfMappingChecksum"),
            "videos": observed.get("videos"),
            "pdfs": observed.get("pdfs"),
        },
    })
    save_state("inventory.json", summary)
    journal("inventory", "complete", summary)
    emit(json.dumps(summary, sort_keys=True))
    return summary


def run_validate(args) -> dict:
    summary = run_inventory(args)
    problems = []
    if summary["catalogueVideos"] != 1937:
        problems.append("video count")
    if summary["cataloguePdfs"] != 727:
        problems.append("pdf count")
    if summary["previousVerificationChecked"] != 1937 or summary["previousVerificationDifferences"] != 0:
        problems.append("previous Drive verification")
    for key in ("duplicateIds", "duplicateCodes", "duplicateFileIds", "duplicatePdfHashes", "missing"):
        if summary[key]:
            problems.append(key)
    if summary["videoChecksum"] != observation().get("videoMappingChecksum"):
        problems.append("video mapping checksum")
    if summary["pdfChecksum"] != observation().get("pdfMappingChecksum"):
        problems.append("pdf mapping checksum")
    report = {"ok": not problems, "problems": problems, **summary}
    save_state("validate.json", report)
    journal("validate", "complete" if report["ok"] else "failed", report)
    emit(json.dumps({"ok": report["ok"], "problems": problems}, sort_keys=True))
    if problems:
        raise IntegrationError("Validation failed: " + ", ".join(problems))
    return report


def run_plan(args, command="plan") -> dict:
    rows = catalogue_rows()
    progress = Progress(len(rows), command)
    result = classify(rows, observation(), progress)
    plan = {
        "command": command,
        "pdfProvider": args.pdf_provider,
        "writes": False,
        "publishes": False,
        "authorizesPlayback": False,
        "summary": summarize(result),
        "actions": result["actions"],
    }
    save_state("integration-plan.json", plan)
    journal(command, "complete", plan["summary"])
    emit(json.dumps(plan["summary"], sort_keys=True))
    return plan


def run_apply(args) -> dict:
    plan = run_plan(args, "apply")
    if not args.approve_write:
        journal("apply", "refused", {"reason": "remote writes require --approve-write"})
        emit("apply refused: remote writes require --approve-write. No database changes were made.")
        return plan
    needed = plan["summary"]["newMappingsRequired"]
    if needed:
        journal("apply", "blocked", {"reason": "remote writes are not authorized for this run", "needed": needed})
        raise IntegrationError("Approved metadata writes are not authorized while mappings still require review.")
    journal("apply", "complete", {"writes": 0, "skipped": plan["summary"]["alreadyConnected"]})
    emit("apply complete: existing mappings matched. writes=0 published=0")
    return plan


def run_pilot(args) -> dict:
    rows = catalogue_rows()
    cleared = [
        row["public_resource_code"]
        for row in rows
        if row["resource_type"] == "video"
        and row.get("distribution_rights_status") == "verified_approved"
        and row.get("publication_eligible") is True
    ]
    result = {
        "authorizedTestVideo": cleared[0] if len(cleared) == 1 and args.test_code == cleared[0] else None,
        "rightsClearedVideos": len(cleared),
        "blocker": None if cleared else "No rights-cleared authorized test video is available. Pilot uses synthetic media.",
        "syntheticPilot": {
            "playback": "covered by API tests",
            "seeking": "HTTP Range bytes",
            "mobile": "Accept-Ranges bytes and video/mp4 responses",
            "expiredCapability": "rejected",
            "unauthorizedAccount": "pending accounts denied",
            "bannedAccount": "banned accounts denied",
            "downloadPermission": "download_allowed required",
            "administratorApproval": "administrator status can request a capability",
        },
        "realMediaEnabled": False,
        "driveCredentialConfigured": False,
    }
    save_state("pilot.json", result)
    journal("pilot", "complete", result)
    emit(json.dumps(result, sort_keys=True))
    return result


def run_verify(args) -> dict:
    report = run_validate(args)
    plan = load_state("integration-plan.json", {})
    result = {
        "ok": report["ok"] and plan.get("publishes") is False,
        "publishedByIntegration": False,
        "writes": 0,
        "videoChecksum": report["videoChecksum"],
        "pdfChecksum": report["pdfChecksum"],
    }
    save_state("verify.json", result)
    journal("verify", "complete", result)
    emit(json.dumps(result, sort_keys=True))
    return result


def run_status(_args) -> dict:
    status = {
        "progress": load_state("progress.json", {}),
        "journal": load_state("journal.json", {}),
        "planSummary": load_state("integration-plan.json", {}).get("summary"),
        "pilot": load_state("pilot.json", {}),
    }
    emit(json.dumps(status, sort_keys=True))
    return status


def run_resume(args) -> dict:
    current = load_state("journal.json", {})
    if current.get("status") in (None, "complete", "refused"):
        emit("resume: no interrupted execution")
        return current
    command = current.get("command") or "dry-run"
    emit(f"resume: continuing {command}")
    return dispatch(command, args)


def run_rollback(_args) -> dict:
    current = load_state("journal.json", {})
    writes = (current.get("details") or {}).get("writes", 0)
    result = {"rolledBack": 0, "writes": writes, "driveChanges": 0}
    journal("rollback", "complete", result)
    emit(json.dumps(result, sort_keys=True))
    return result


def dispatch(command: str, args) -> dict:
    if command == "inventory":
        return run_inventory(args)
    if command == "validate":
        return run_validate(args)
    if command in ("plan", "dry-run"):
        return run_plan(args, command)
    if command == "apply":
        return run_apply(args)
    if command == "pilot":
        return run_pilot(args)
    if command == "verify":
        return run_verify(args)
    if command == "status":
        return run_status(args)
    if command == "resume":
        return run_resume(args)
    if command == "rollback":
        return run_rollback(args)
    raise IntegrationError(f"Unknown command: {command}")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Never Lost Japan media integration")
    parser.add_argument("command", nargs="?", default="dry-run", choices=COMMANDS)
    parser.add_argument("--approve-write", action="store_true")
    parser.add_argument("--refresh-drive", action="store_true")
    parser.add_argument("--pdf-provider", default="local_filesystem")
    parser.add_argument("--test-code", default="")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        dispatch(args.command, args)
        return 0
    except IntegrationError as error:
        emit(str(error))
        return 1


if __name__ == "__main__":
    sys.exit(main())
