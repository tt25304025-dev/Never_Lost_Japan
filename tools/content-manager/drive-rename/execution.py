import concurrent.futures
import contextlib
import os
import queue
import sqlite3
import time
import re
import uuid

from catalogue import BACKUP, OUT, PLAN, blob, digest, filename, folded, read, require
from drive_api import SafetyError, Transient

@contextlib.contextmanager
def exclusive(out):
    with (out/"operator.lock").open("a+b") as f:
        if not f.tell():
            f.write(b"0")
            f.flush()
        f.seek(0)
        if os.name=="nt":
            import msvcrt
            msvcrt.locking(f.fileno(),msvcrt.LK_NBLCK,1)
        else:
            import fcntl
            fcntl.flock(f,fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield

class Journal:
    def __init__(self, path):
        self.path=path
        with self.connection() as db:
            db.executescript("""
            CREATE TABLE IF NOT EXISTS batches(id TEXT PRIMARY KEY, plan TEXT, direction TEXT, scope TEXT);
            CREATE TABLE IF NOT EXISTS members(batch TEXT, identity TEXT, PRIMARY KEY(batch,identity));
            CREATE TABLE IF NOT EXISTS state(plan TEXT, identity TEXT, phase TEXT, version TEXT,
               PRIMARY KEY(plan,identity));
            CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY, ts TEXT DEFAULT CURRENT_TIMESTAMP,
               batch TEXT, identity TEXT, phase TEXT, detail TEXT);
            CREATE TABLE IF NOT EXISTS finished(batch TEXT PRIMARY KEY);
            CREATE TABLE IF NOT EXISTS owners(plan TEXT, identity TEXT, batch TEXT, PRIMARY KEY(plan,identity));
            """)
    @contextlib.contextmanager
    def connection(self):
        db=sqlite3.connect(self.path,timeout=30)
        try:
            with db:
                yield db
        finally:
            db.close()

    def batch(self, checksum, direction, scope, rows):
        bid=uuid.uuid4().hex
        with self.connection() as db:
            db.execute("INSERT INTO batches VALUES(?,?,?,?)",(bid,checksum,direction,scope))
            db.executemany("INSERT INTO members VALUES(?,?)",[(bid,r["identity"]) for r in rows])
        return bid

    def lookup(self,bid):
        with self.connection() as db:
            if not bid:
                item=db.execute("SELECT id FROM batches ORDER BY rowid DESC LIMIT 1").fetchone()
                require(item,"No recorded batch")
                bid=item[0]
            data=db.execute("SELECT plan,direction,scope FROM batches WHERE id=?",(bid,)).fetchone()
            require(data,"Unknown batch")
            keys={r[0] for r in db.execute("SELECT identity FROM members WHERE batch=?",(bid,))}
            return bid,*data,keys

    def state(self,checksum,identity):
        with self.connection() as db:
            return db.execute("SELECT phase,version FROM state WHERE plan=? AND identity=?",(checksum,identity)).fetchone()

    def applied_members(self,bid):
        with self.connection() as db:
            return {r[0] for r in db.execute("SELECT identity FROM owners WHERE batch=?",(bid,))}

    def superseded(self,bid):
        with self.connection() as db:
            return {r[0] for r in db.execute("""
                SELECT DISTINCT e.identity FROM events e JOIN batches b ON b.id=e.batch
                JOIN batches prior ON prior.id=? AND b.plan=prior.plan
                WHERE b.rowid>prior.rowid AND e.phase!='error'""",(bid,))}

    def finished(self,bid):
        with self.connection() as db:
            return bool(db.execute("SELECT 1 FROM finished WHERE batch=?",(bid,)).fetchone())

    def record(self,checksum,bid,identity,phase,version):
        with self.connection() as db:
            if phase=="applying":
                db.execute("INSERT OR IGNORE INTO owners VALUES(?,?,?)",(checksum,identity,bid))
            elif phase=="rolled_back":
                db.execute("DELETE FROM owners WHERE plan=? AND identity=?",(checksum,identity))
            db.execute("INSERT OR REPLACE INTO state VALUES(?,?,?,?)",(checksum,identity,phase,str(version)))
            db.execute("INSERT INTO events(batch,identity,phase,detail) VALUES(?,?,?,?)",(bid,identity,phase,str(version)))

    def error(self,bid,identity,error):
        with self.connection() as db:
            db.execute("INSERT INTO events(batch,identity,phase,detail) VALUES(?,?,'error',?)",(bid,identity,str(error)))

def approved_plan(out, checksum, writing):
    data=(out/PLAN).read_bytes()
    actual=digest(data)
    require(not writing or checksum==actual,"Remote writes require --execute and the approved plan SHA-256")
    plan=read(out/PLAN)
    require(plan["backupSha256"]==digest((out/BACKUP).read_bytes()),"Original backup changed")
    require(plan["inventorySha256"]==digest((out/"drive_inventory.private.json").read_bytes()),"Inventory changed; regenerate and review plan")
    for r in plan["rows"]:
        if r["matchStatus"]=="safe":
            require(r["proposedFilename"]==filename(r["sourceLessonId"],r["selectedDisplayTitleJa"])[0]
                    and r["fileId"]==r["historicalId"] and not r["issues"],"Invalid executable plan row")
    return actual,plan

def check_object(row,live):
    snap=row["snapshot"]
    for field in ("id","parents","size","mimeType","md5Checksum"):
        require(live.get(field)==snap.get(field),f"Stale {field} for {row['identity']}")
    require(live.get("trashed") is False and live.get("canRename") is True,"Permission revoked or trashed")
    require(bool(live.get("etag") and live.get("version")),"Missing update precondition")

def check_tree(client,plan):
    require(client.root()==plan["root"],"Owner account or root path changed")
    for folder in plan["folders"]:
        actual=client.get(folder["id"])
        require(not actual.get("trashed") and all(actual.get(k)==folder[k] for k in ("name","parents","mimeType")),
                "Folder was renamed or moved")

def run_one(client, journal, checksum, bid, row, direction, sleep=time.sleep):
    identity=row["identity"]
    old,new=row["originalFilename"],row["proposedFilename"]
    undo=direction=="rollback"
    src,dst=(new,old) if undo else (old,new)
    intent,done=("undoing","rolled_back") if undo else ("applying","applied")
    for attempt in range(6):
        state=journal.state(checksum,identity)
        phase,version=state or ("untouched",str(row["snapshot"]["version"]))
        live=client.guard(row["fileId"])
        check_object(row,live)
        now=str(live["version"])
        if phase==done:
            require(live["name"]==dst and now==version,"Completed row changed externally")
            return "already_"+done
        if phase==intent and live["name"]==dst:
            require(int(now)==int(version)+1,"Ambiguous version after interruption")
            journal.record(checksum,bid,identity,done,now)
            return "reconciled"
        if undo and phase=="applying":
            if live["name"]==old and now==version:
                journal.record(checksum,bid,identity,"rolled_back",now)
                return "never_applied"
            require(live["name"]==new and int(now)==int(version)+1,"Uncertain prior application")
            journal.record(checksum,bid,identity,"applied",now)
            continue
        allowed=("applied","undoing") if undo else ("untouched","rolled_back","applying")
        require(phase in allowed,"Incompatible journal direction; resume the interrupted operation")
        require(live["name"]==src and now==version,"Remote name or version changed outside this operation")
        siblings=client.names(row["originalParent"])
        require(not any(f["id"]!=row["fileId"] and folded(f["name"])==folded(dst) for f in siblings),
                "Another item occupies the destination filename")
        lesson_pattern=rf"0*{row['sourceLessonId']}(?: - .+)?\.mp4"
        require(not any(f["id"]!=row["fileId"] and re.fullmatch(lesson_pattern,f["name"],re.I) for f in siblings),
                "Another file now has this lesson identity")
        journal.record(checksum,bid,identity,intent,now)
        try:
            reply=client.patch_name(row["fileId"],dst,live["etag"])
            require(reply.get("id")==row["fileId"] and reply.get("title")==dst,"Unexpected update response")
        except Transient:
            if attempt<5:
                sleep(min(2**attempt,16))
            continue
        after=client.guard(row["fileId"])
        check_object(row,after)
        require(after["name"]==dst and str(after["version"])==str(reply["version"]),"Post-write verification failed")
        journal.record(checksum,bid,identity,done,after["version"])
        require(not any(f["id"]!=row["fileId"] and folded(f["name"])==folded(dst)
                        for f in client.names(row["originalParent"])), "Concurrent sibling conflict after update")
        return done
    raise Transient("Write reconciliation exhausted; resume this batch")

def run_batch(client,journal,checksum,bid,rows,direction,workers):
    def work(row):
        identity=row["identity"]
        print(f"{identity}: {direction} started",flush=True)
        try:
            result=run_one(client,journal,checksum,bid,row,direction)
            print(f"{identity}: {result}",flush=True)
        except Exception as e:
            print(f"{identity}: FAILED: {e}",flush=True)
            journal.error(bid,identity,e)
            return False
        return True

    errors=0
    if workers==1:
        for row in rows:
            if not work(row):
                errors=1
                break
    else:
        completed=queue.Queue()
        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
            pending=0
            iterator=iter(rows)
            while True:
                while not errors and pending<workers:
                    row=next(iterator,None)
                    if row is None:
                        break
                    pool.submit(work,row).add_done_callback(completed.put)
                    pending+=1
                if not pending:
                    break
                try:
                    future=completed.get(timeout=10)
                except queue.Empty:
                    print(f"{pending} rows still in flight",flush=True)
                    continue
                errors+=not future.result()
                pending-=1
    require(not errors,f"{errors} rows need review; see SQLite events for batch {bid}")
    with journal.connection() as db:
        db.execute("INSERT OR IGNORE INTO finished VALUES(?)",(bid,))

