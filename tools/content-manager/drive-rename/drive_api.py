"""Metadata-only Drive client. Only patch_name can issue a mutation."""
import json
import os
import re
import shutil
import subprocess
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import deque

FOLDER = "application/vnd.google-apps.folder"
FIELDS = "id,name,parents,size,mimeType,modifiedTime,md5Checksum,sha256Checksum,version,trashed,capabilities(canRename,canListChildren)"
class SafetyError(RuntimeError):
    pass

class Transient(RuntimeError):
    pass

def drive_id(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]+", value):
        raise SafetyError("Invalid Drive ID")
    return value

class Drive:
    def __init__(self, rate=6, progress=None):
        if not 0 < rate <= 100:
            raise ValueError("rate must be greater than zero and at most 100")
        self.delay = 1 / rate
        self.lock = threading.Lock()
        self.next_request = self.expires = 0
        self.token = None
        self.progress = progress

    def headers(self):
        with self.lock:
            now = time.monotonic()
            if now >= self.expires:
                exe = shutil.which("gcloud.cmd" if os.name == "nt" else "gcloud")
                if not exe:
                    raise SafetyError("gcloud is unavailable")
                if self.progress:
                    self.progress("Refreshing Drive authorization")
                try:
                    proc = subprocess.run([exe, "auth", "print-access-token", "--quiet"],
                                          capture_output=True, timeout=30)
                except subprocess.TimeoutExpired:
                    raise SafetyError("Drive authorization timed out after 30 seconds") from None
                if proc.returncode or not proc.stdout.strip():
                    raise SafetyError("Owner sign-in required: gcloud auth login --enable-gdrive-access")
                self.token = proc.stdout.strip().decode("ascii")
                self.expires = now + 2400
            pause = max(0, self.next_request - time.monotonic())
            self.next_request = time.monotonic() + pause + self.delay
            token = self.token
        time.sleep(pause)
        return {"Authorization": "Bearer " + token, "Content-Type": "application/json"}

    def request(self, path, params, payload=None, etag=None):
        url = "https://www.googleapis.com/drive/" + path + "?" + urllib.parse.urlencode(params)
        for attempt in range(5):
            method = "GET" if payload is None else "PATCH"
            if self.progress:
                resource = "folder listing" if path == "v3/files" else "file metadata"
                self.progress(f"Drive {method} {resource}, attempt {attempt+1}/5")
            headers = self.headers()
            if etag:
                headers["If-Match"] = etag
            req = urllib.request.Request(url, headers=headers, method=method,
                                         data=None if payload is None else json.dumps(payload).encode())
            try:
                with urllib.request.urlopen(req, timeout=15) as resp:
                    return json.load(resp)
            except urllib.error.HTTPError as err:
                status = err.code
                try:
                    reasons = [i.get("reason") for i in json.load(err)["error"].get("errors", [])]
                except (ValueError, KeyError):
                    reasons = []
                if status == 401 and attempt == 0:
                    with self.lock:
                        self.expires = 0
                    continue
                retryable = status in (408, 429, 500, 502, 503, 504) or (
                    status == 403 and any(r in ("rateLimitExceeded","userRateLimitExceeded") for r in reasons))
                if not retryable:
                    raise SafetyError(f"Drive HTTP {status} ({', '.join(filter(None,reasons))}); recheck access or stale metadata") from None
                retry_after = err.headers.get("Retry-After","0")
                delay = max(2 ** attempt, int(retry_after) if retry_after.isdigit() else 0)
            except (TimeoutError, OSError) as err:
                delay = 2 ** attempt
            # A write may have succeeded. Re-read the file before retrying.
            if payload is not None:
                raise Transient("Transient or uncertain Drive PATCH") from None
            if attempt < 4:
                if self.progress:
                    self.progress(f"Drive {method} retry in {min(delay,30)} seconds")
                time.sleep(min(delay,30))
        raise Transient("Metadata retries exhausted")

    def get(self, fid):
        return self.request("v3/files/" + drive_id(fid), {"fields": FIELDS})

    def observe_rename_metadata(self, fid):
        path = "v3/files/" + drive_id(fid)
        fields = (
            "id,name,parents,size,mimeType,md5Checksum,sha1Checksum,sha256Checksum,version,trashed,"
            "shared,ownedByMe,capabilities,videoMediaMetadata,webViewLink,headRevisionId,hasThumbnail,"
            "contentRestrictions,downloadRestrictions,inheritedPermissionsDisabled,viewersCanCopyContent,"
            "writersCanShare,copyRequiresWriterPermission"
        )
        metadata = self.request(path, {"fields": fields})
        params = {"fields": "nextPageToken,permissions(id,type,role,allowFileDiscovery,domain,emailAddress,"
                  "expirationTime,deleted,pendingOwner,permissionDetails,inheritedPermissionsDisabled,view)",
                  "pageSize": 100}
        permissions = []
        while True:
            page = self.request(path + "/permissions", params)
            permissions.extend(page["permissions"])
            if not page.get("nextPageToken"):
                break
            params["pageToken"] = page["nextPageToken"]
        for entry in permissions:
            if "permissionDetails" in entry:
                entry["permissionDetails"].sort(key=lambda detail: json.dumps(detail, sort_keys=True))
        metadata["acl"] = sorted(permissions, key=lambda entry: (entry["id"], entry.get("view", "")))
        return metadata

    def names(self,parent):
        return self.children(parent,fields="id,name")

    def children(self, parent, name=None, fields=FIELDS):
        q = f"'{drive_id(parent)}' in parents and trashed = false"
        if name is not None:
            q += " and name = '" + name.replace("\\","\\\\").replace("'","\\'") + "'"
        params = {"q": q, "fields": f"nextPageToken,incompleteSearch,files({fields})",
                  "pageSize": 1000, "spaces": "drive"}
        files = []
        while True:
            result = self.request("v3/files", params)
            if result.get("incompleteSearch"):
                raise SafetyError("Incomplete Drive listing")
            files.extend(result["files"])
            if not result.get("nextPageToken"):
                return files
            params["pageToken"] = result["nextPageToken"]

    def root(self):
        parent = self.get("root")["id"]
        for name in ("NeverLost", "videos"):
            matches = [f for f in self.children(parent, name) if f["mimeType"] == FOLDER]
            if len(matches) != 1:
                raise SafetyError(f"Expected one {name} folder under the owner account; found {len(matches)}")
            parent = matches[0]["id"]
        return parent

    def snapshot(self):
        root = self.root()
        queue = deque([(root,"")])
        files = []
        seen = {root}
        while queue:
            parent, path = queue.popleft()
            for row in self.children(parent):
                if row["id"] in seen or row.get("parents") != [parent]:
                    raise SafetyError("Duplicate listing or unexpected parent")
                seen.add(row["id"])
                row["folderPath"] = path
                row["canRename"] = row.get("capabilities",{}).get("canRename")
                files.append(row)
                if row["mimeType"] == FOLDER:
                    if row.get("capabilities",{}).get("canListChildren") is False:
                        raise SafetyError("Folder listing permission denied")
                    queue.append((row["id"], "/".join(filter(None,(path,row["name"])))))
        return {"root":root,"complete":True,"source":"owner API","entries":files}

    def guard(self, fid):
        value = self.request("v2/files/" + drive_id(fid), {"fields":"id,title,etag,version,parents(id),labels(trashed),mimeType,fileSize,md5Checksum,modifiedDate,capabilities(canRename)"})
        return {"id":value["id"], "name":value["title"], "etag":value["etag"], "version":value["version"],
                "parents":[p["id"] for p in value.get("parents",[])], "trashed":value["labels"]["trashed"],
                "mimeType":value["mimeType"], "size":value.get("fileSize"), "md5Checksum":value.get("md5Checksum"),
                "canRename":value.get("capabilities",{}).get("canRename")}

    def patch_name(self, fid, name, etag):
        if not etag:
            raise SafetyError("Missing conditional update token")
        return self.request("v2/files/" + drive_id(fid), {"fields":"id,title,version,etag"},
                            {"title":name}, etag)

