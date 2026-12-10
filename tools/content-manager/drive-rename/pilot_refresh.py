"""Revalidate the approved pilot against its original owner metadata."""
import re

from catalogue import BACKUP, FOLDER, folded, read, require, save
from execution import run_one

BACKUP_FIELDS = ("id", "name", "parents", "size", "mimeType", "md5Checksum", "sha256Checksum")


def compare(expected, current, allowed, identity):
    changes = {key for key in expected.keys() | current.keys() if expected.get(key) != current.get(key)}
    require(changes <= allowed, f"Unexpected metadata change for {identity}: {', '.join(sorted(changes - allowed))}")


def refresh(client, journal, checksum, plan, rows, out):
    require({row["identity"] for row in rows} == set(plan["pilot"]) and len(rows) == 5, "Expected exactly the approved pilot")
    require(all(journal.state(checksum, row["identity"]) is None for row in rows), "Existing pilot write state requires review")
    baseline = read(out / "LV02B9_pilot" / "before.private.json")["files"]
    backup = {row["identity"]: row for row in read(out / BACKUP)["records"]}
    root = client.root()
    require(root == plan["root"], "Wrong Drive collection")
    folder_ids = {"": root}
    saved_folders = {(f["folderPath"], f["name"]): f for f in plan["folders"]}
    refreshed = {}
    for row in rows:
        identity = row["identity"]
        original = backup[identity]
        expected = baseline[identity]
        require(all(original[key] == row[key] for key in ("fileId", "originalFilename", "originalParent", "proposedFilename", "snapshot")),
                f"Backup mismatch for {identity}")
        snap = original["snapshot"]
        require(all(expected.get(key) == snap.get(key) for key in (*BACKUP_FIELDS, "version"))
                and expected.get("headRevisionId") and expected.get("acl") and expected.get("ownedByMe"),
                f"Incomplete or mismatched original metadata for {identity}")
        parent_path = ""
        for part in row["expectedFolder"].split("/"):
            path = "/".join(filter(None, (parent_path, part)))
            if path not in folder_ids:
                parent = folder_ids[parent_path]
                saved = saved_folders[parent_path, part]
                found = [f for f in client.children(parent, part) if f["mimeType"] == FOLDER]
                require(len(found) == 1 and found[0]["id"] == saved["id"] and found[0]["parents"] == [parent],
                        f"Folder changed: {path}")
                folder_ids[path] = saved["id"]
            parent_path = path
        require(folder_ids[parent_path] == row["originalParent"], f"Parent changed for {identity}")
        current = client.observe_rename_metadata(row["fileId"])
        compare(expected, current, {"version", "hasThumbnail"}, identity)
        require(current.get("capabilities", {}).get("canRename") is True and current.get("trashed") is False,
                f"Rename permission or trash status changed for {identity}")
        require(int(current["version"]) >= int(expected["version"]), f"Drive version moved backward for {identity}")
        siblings = client.names(row["originalParent"])
        pattern = rf"0*{row['sourceLessonId']}(?: - .+)?\.mp4"
        require(not any(f["id"] != row["fileId"] and
                        (folded(f["name"]) == folded(row["proposedFilename"]) or re.fullmatch(pattern, f["name"], re.I))
                        for f in siblings), f"Sibling conflict for {identity}")
        refreshed[identity] = current
    return refreshed


def verify(client, journal, checksum, rows, baseline):
    verified = {}
    for row in rows:
        identity = row["identity"]
        live = client.observe_rename_metadata(row["fileId"])
        compare(baseline[identity], live, {"version", "name"}, identity)
        require(live["name"] == row["proposedFilename"] and
                journal.state(checksum, identity) == ("applied", live["version"]),
                f"Name or journal verification failed for {identity}")
        verified[identity] = live
    return verified


def apply_refreshed(client, journal, checksum, rows, baseline, out):
    # The override is in memory and scoped to the approved five rows. The backup
    # and approved plan continue to carry the original inventory versions.
    rows = [{**r, "snapshot": {**r["snapshot"], "version": baseline[r["identity"]]["version"]}} for r in rows]
    batch = journal.batch(checksum, "apply", "pilot", rows)
    try:
        for row in rows:
            identity = row["identity"]
            require(client.observe_rename_metadata(row["fileId"]) == baseline[identity], f"Pilot baseline changed for {identity}")
            try:
                run_one(client, journal, checksum, batch, row, "apply")
                verify(client, journal, checksum, [row], baseline)
            except Exception as error:
                journal.error(batch, identity, error)
                raise
        proof = verify(client, journal, checksum, rows, baseline)
        _, approved, direction, scope, members = journal.lookup(batch)
        require((approved, direction, scope) == (checksum, "apply", "pilot") and members == set(proof)
                and journal.applied_members(batch) == members, "Unexpected pilot journal membership")
        with journal.connection() as db:
            require(db.execute("PRAGMA integrity_check").fetchone() == ("ok",), "Journal integrity check failed")
            db.execute("INSERT INTO finished VALUES(?)", (batch,))
        save(out / "LV02B9_pilot" / "refreshed_verification.private.json", {"batch": batch, "before": baseline, "after": proof})
    except BaseException:
        owned = journal.applied_members(batch)
        affected = [r for r in reversed(rows) if r["identity"] in owned]
        if affected:
            rollback = journal.batch(checksum, "rollback", "pilot", affected)
            failures = []
            for row in affected:
                try:
                    run_one(client, journal, checksum, rollback, row, "rollback")
                except Exception as error:
                    journal.error(rollback, row["identity"], error)
                    failures.append(row["identity"])
            require(not failures, f"Rollback needs review for: {', '.join(failures)}")
            with journal.connection() as db:
                db.execute("INSERT INTO finished VALUES(?)", (rollback,))
        raise
    return batch
