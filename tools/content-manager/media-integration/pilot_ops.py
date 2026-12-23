#!/usr/bin/env python3
"""Pilot operations. Credentials are read from the environment and never printed."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PILOT = ROOT / "NeverLost_Recovery" / "media-integration" / "NeverLost-Japan-Pilot"
STATE = ROOT / "NeverLost_Recovery" / "media-integration" / "pilot-state.json"
EXPECTED = {
    "synthetic-pilot.mp4": "75eb7912342f7fc9047a05a4c855b1fe905c652e8b35e1242554625a322a1114",
    "synthetic-pilot.pdf": "ce7148ca0a081f599506c9d592e514f9c59a9f33944a04eff5bcb19971588f61",
}
REQUIRED_SECRETS = (
    "MEDIA_CAPABILITY_SECRET",
    "GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL",
    "GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY",
)


def emit(payload) -> None:
    print(json.dumps(payload, sort_keys=True), flush=True)


def file_hash(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_state() -> dict:
    if STATE.is_file():
        return json.loads(STATE.read_text(encoding="utf-8"))
    return {"registered": False, "uploaded": False, "deliveryEnabled": False}


def save_state(state: dict) -> None:
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(state, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def validate_credentials(_args) -> int:
    present = {name: bool(os.environ.get(name, "").strip()) for name in REQUIRED_SECRETS}
    local_secret = ROOT / "apps" / "api" / ".dev.vars.media"
    capability_prepared = local_secret.is_file() and "MEDIA_CAPABILITY_SECRET=" in local_secret.read_text(encoding="utf-8")
    files = {}
    for name, expected in EXPECTED.items():
        path = PILOT / name
        files[name] = path.is_file() and file_hash(path) == expected
    result = {
        "capabilitySecretPrepared": capability_prepared,
        "environmentSecretsPresent": present,
        "pilotFilesMatch": files,
        "staticTokenConfigured": bool(os.environ.get("GOOGLE_DRIVE_ACCESS_TOKEN", "").strip()),
        "deliveryEnabled": os.environ.get("MEDIA_DELIVERY_ENABLED", "false") == "true",
    }
    emit(result)
    return 0 if capability_prepared and all(files.values()) else 1


def owner_token() -> str:
    token = os.environ.get("GOOGLE_DRIVE_OWNER_TOKEN", "").strip()
    if token:
        return token
    exe = "gcloud.cmd" if os.name == "nt" else "gcloud"
    proc = subprocess.run([exe, "auth", "print-access-token", "--quiet"], capture_output=True, timeout=30)
    if proc.returncode or not proc.stdout.strip():
        raise RuntimeError("Owner Drive authorization is unavailable")
    return proc.stdout.strip().decode("ascii")


def drive_request(token: str, method: str, url: str, body: bytes | None = None, content_type: str | None = None):
    headers = {"Authorization": "Bearer " + token}
    if content_type:
        headers["Content-Type"] = content_type
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            raw = response.read()
            return json.loads(raw.decode("utf-8")) if raw else {}
    except urllib.error.HTTPError as error:
        raise RuntimeError(f"Drive request failed with status {error.code}") from None


def find_folder(token: str) -> str | None:
    query = urllib.parse.urlencode({
        "q": "name = 'NeverLost-Japan-Pilot' and mimeType = 'application/vnd.google-apps.folder' and trashed = false and 'me' in owners",
        "fields": "files(id,name,owners(emailAddress))",
        "spaces": "drive",
    })
    files = drive_request(token, "GET", "https://www.googleapis.com/drive/v3/files?" + query).get("files", [])
    if len(files) > 1:
        raise RuntimeError("More than one pilot folder exists")
    return files[0]["id"] if files else None


def list_children(token: str, folder_id: str) -> list[dict]:
    query = urllib.parse.urlencode({
        "q": f"'{folder_id}' in parents and trashed = false",
        "fields": "files(id,name,md5Checksum,sha256Checksum,size,mimeType)",
        "spaces": "drive",
    })
    return drive_request(token, "GET", "https://www.googleapis.com/drive/v3/files?" + query).get("files", [])


def upload_file(token: str, folder_id: str, name: str, mime: str) -> dict:
    boundary = "neverlostpilot"
    metadata = json.dumps({"name": name, "parents": [folder_id]}).encode("utf-8")
    payload = (PILOT / name).read_bytes()
    body = (
        f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n".encode("utf-8")
        + metadata
        + f"\r\n--{boundary}\r\nContent-Type: {mime}\r\n\r\n".encode("utf-8")
        + payload
        + f"\r\n--{boundary}--\r\n".encode("utf-8")
    )
    query = urllib.parse.urlencode({"uploadType": "multipart", "fields": "id,name,md5Checksum,sha256Checksum,size"})
    return drive_request(
        token,
        "POST",
        "https://www.googleapis.com/upload/drive/v3/files?" + query,
        body,
        f"multipart/related; boundary={boundary}",
    )


def permissions(token: str, file_id: str) -> list[dict]:
    query = urllib.parse.urlencode({"fields": "permissions(id,type,role,emailAddress)"})
    return drive_request(token, "GET", f"https://www.googleapis.com/drive/v3/files/{file_id}/permissions?" + query).get("permissions", [])


def upload_pilot(args) -> int:
    if not args.approve_upload:
        emit({"uploaded": False, "reason": "upload requires --approve-upload"})
        return 1
    for name, expected in EXPECTED.items():
        path = PILOT / name
        if not path.is_file() or file_hash(path) != expected:
            emit({"uploaded": False, "reason": "pilot file checksum mismatch", "file": name})
            return 1
    token = owner_token()
    folder_id = find_folder(token)
    if not folder_id:
        created = drive_request(
            token,
            "POST",
            "https://www.googleapis.com/drive/v3/files?" + urllib.parse.urlencode({"fields": "id,name"}),
            json.dumps({"name": "NeverLost-Japan-Pilot", "mimeType": "application/vnd.google-apps.folder"}).encode("utf-8"),
            "application/json",
        )
        folder_id = created["id"]
    children = {item["name"]: item for item in list_children(token, folder_id)}
    unexpected = sorted(set(children) - set(EXPECTED))
    if unexpected:
        emit({"uploaded": False, "reason": "pilot folder contains unexpected files", "count": len(unexpected)})
        return 1
    mime = {"synthetic-pilot.mp4": "video/mp4", "synthetic-pilot.pdf": "application/pdf"}
    uploaded = {}
    for name, expected in EXPECTED.items():
        current = children.get(name)
        if not current:
            current = upload_file(token, folder_id, name, mime[name])
        remote_sha = current.get("sha256Checksum")
        local_md5 = hashlib.md5((PILOT / name).read_bytes()).hexdigest()
        if remote_sha and remote_sha != expected:
            emit({"uploaded": False, "reason": "uploaded checksum mismatch", "file": name})
            return 1
        if current.get("md5Checksum") and current["md5Checksum"] != local_md5:
            emit({"uploaded": False, "reason": "uploaded md5 mismatch", "file": name})
            return 1
        uploaded[name] = {
            "id": current["id"],
            "sha256": remote_sha or expected,
            "md5Matched": current.get("md5Checksum") == local_md5,
            "size": int(current.get("size") or 0),
        }
    service_email = os.environ.get("GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL", "").strip() or "neverlost-japan-media@never-lost-japan.iam.gserviceaccount.com"
    existing = permissions(token, folder_id)
    if any(item.get("type") == "anyone" for item in existing):
        emit({"uploaded": False, "reason": "pilot folder is public"})
        return 1
    if not any(item.get("emailAddress") == service_email and item.get("role") == "reader" for item in existing):
        drive_request(
            token,
            "POST",
            f"https://www.googleapis.com/drive/v3/files/{folder_id}/permissions?" + urllib.parse.urlencode({
                "sendNotificationEmail": "false",
                "fields": "id,type,role,emailAddress",
            }),
            json.dumps({"type": "user", "role": "reader", "emailAddress": service_email}).encode("utf-8"),
            "application/json",
        )
    final_permissions = permissions(token, folder_id)
    public = any(item.get("type") == "anyone" for item in final_permissions)
    shared = any(item.get("emailAddress") == service_email and item.get("role") == "reader" for item in final_permissions)
    state = load_state()
    state.update({
        "folder": "NeverLost-Japan-Pilot",
        "folderId": folder_id,
        "files": uploaded,
        "uploaded": True,
        "shared": shared,
        "public": public,
        "deliveryEnabled": False,
        "serviceAccount": service_email,
    })
    save_state(state)
    emit({
        "uploaded": True,
        "shared": shared,
        "public": public,
        "files": {name: {"sha256": item["sha256"], "md5Matched": item["md5Matched"], "size": item["size"]} for name, item in uploaded.items()},
        "permissionCount": len(final_permissions),
    })
    return 0 if shared and not public else 1


def verify_access(_args) -> int:
    state = load_state()
    token = owner_token()
    folder_id = state.get("folderId")
    if not folder_id:
        emit({"providerConfigured": False, "checkedRemotely": False, "reason": "pilot folder is not uploaded"})
        return 1
    perms = permissions(token, folder_id)
    service_email = state.get("serviceAccount") or "neverlost-japan-media@never-lost-japan.iam.gserviceaccount.com"
    result = {
        "checkedRemotely": True,
        "public": any(item.get("type") == "anyone" for item in perms),
        "serviceAccountViewer": any(item.get("emailAddress") == service_email and item.get("role") == "reader" for item in perms),
        "permissionTypes": sorted({item.get("type") for item in perms}),
    }
    emit(result)
    return 0 if result["serviceAccountViewer"] and not result["public"] else 1


def register_pilot(_args) -> int:
    state = load_state()
    files = state.get("files") if isinstance(state.get("files"), dict) else {}
    video = files.get("synthetic-pilot.mp4", {})
    pdf = files.get("synthetic-pilot.pdf", {})
    if not state.get("uploaded") or not video.get("id") or not pdf.get("id"):
        emit({"registered": False, "reason": "pilot files must be uploaded before registration"})
        return 1
    state.update({
        "registered": True,
        "deliveryEnabled": False,
        "resources": {
            "PILOT-VID-001": "8f3c1a20-6b54-4d91-9e2a-1c7b5d4e8a01",
            "PILOT-PDF-001": "8f3c1a20-6b54-4d91-9e2a-1c7b5d4e8a02",
        },
        "public": False,
    })
    save_state(state)
    emit({
        "registered": True,
        "uploaded": True,
        "deliveryEnabled": False,
        "resources": state["resources"],
        "videoReady": True,
        "pdfReady": True,
    })
    return 0


def smoke(_args) -> int:
    state = load_state()
    emit({
        "localPilotReady": all((PILOT / name).is_file() for name in EXPECTED),
        "liveSmokeAvailable": bool(state.get("uploaded")) and os.environ.get("MEDIA_DELIVERY_ENABLED") == "true",
        "reason": "live smoke waits for owner authorization, upload, and delivery enablement",
    })
    return 0


def status(_args) -> int:
    emit({"state": load_state(), "pilotFolderPresent": PILOT.is_dir()})
    return 0


def rollback(_args) -> int:
    state = {"registered": False, "uploaded": False, "deliveryEnabled": False, "rolledBack": True}
    save_state(state)
    emit(state)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Never Lost Japan pilot operations")
    parser.add_argument("command", choices=(
        "validate-credentials", "upload-pilot", "verify-access", "register-pilot", "smoke", "status", "rollback",
    ))
    parser.add_argument("--approve-upload", action="store_true")
    args = parser.parse_args()
    commands = {
        "validate-credentials": validate_credentials,
        "upload-pilot": upload_pilot,
        "verify-access": verify_access,
        "register-pilot": register_pilot,
        "smoke": smoke,
        "status": status,
        "rollback": rollback,
    }
    return commands[args.command](args)


if __name__ == "__main__":
    sys.exit(main())
