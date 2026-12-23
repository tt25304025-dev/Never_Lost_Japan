
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { admin } from "@/lib/api";
import { formatValidationReason, maskNicDisplay } from "@/lib/nic";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { Loading, PageFrame, Pagination, Problem, RequireAccount } from "@/components/PageFrame";

const tabs = [
  ["overview", "Overview"], ["registrations", "Registrations"], ["users", "Users"], ["eligibility", "Google eligibility"],
  ["resources", "Resources"], ["audit", "Audit history"],
] as const;

function Dashboard() {
  const { value, error } = useLoad(admin.statistics);
  if (error) return <Problem error={error} />;
  if (!value) return <Loading>Loading statistics…</Loading>;
  const metrics = [
    ["Total users", value.totalUsers], ["Daily active users", value.dailyActiveUsers],
    ["Pending accounts", value.pendingUsers], ["Approved accounts", value.approvedUsers], ["Banned accounts", value.bannedUsers],
    ["Total registrations", value.registrations?.total ?? 0],
    ["Auto-approved NICs", value.registrations?.autoApproved ?? 0],
    ["Pending NIC reviews", value.registrations?.pendingReview ?? 0],
    ["Rejected registrations", value.registrations?.rejected ?? 0],
    ["Authorized video opens today", value.authorizedVideoOpensToday], ["Authorized video opens, all time", value.authorizedVideoOpensTotal],
    ["Resources", value.resources.total], ["Videos", value.resources.videos], ["PDFs", value.resources.pdfs],
    ["Published resources", value.resources.published],
  ];
  return <>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map(([label, number]) => <dl key={label} className="nl-panel">
        <dt className="break-words text-sm text-white/75">{label}</dt>
        <dd className="mt-2 text-2xl font-bold text-[#C8A45D]">{Number(number).toLocaleString("en")}</dd>
      </dl>)}
    </div>
    <p className="text-sm text-white/65">Authorized video opens count grants to open a video. Activity is reported by the backend reporting day.</p>
  </>;
}

function ConfirmDialog({ title, confirm, cancel }: { title: string; confirm: () => void; cancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return <dialog ref={dialog} aria-labelledby="confirm-action" onCancel={cancel}
    className="nl-panel fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md text-white backdrop:bg-black/70">
    <h3 id="confirm-action" className="mb-3 break-words font-semibold">{title}</h3>
    <div className="flex flex-wrap gap-2">
      <button className="nl-button" onClick={confirm}>Confirm</button>
      <button className="nl-button" autoFocus onClick={cancel}>Cancel</button>
    </div>
  </dialog>;
}

type Mutation = { title: string; run: () => Promise<unknown>; message: string };
function useMutation() {
  const [revision, setRevision] = useState(0);
  const [operation, setOperation] = useState<Mutation>();
  const [error, setError] = useState<Error>();
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(next: Mutation) {
    setOperation(undefined);
    setError(undefined);
    setSuccess("");
    setBusy(true);
    try {
      await next.run();
      setSuccess(next.message);
      setRevision((value) => value + 1);
      return true;
    } catch (failure) {
      setError(failure as Error);
      return false;
    } finally { setBusy(false); }
  }

  return { revision, busy, run, confirm: setOperation, notice: <>
    {error && <Problem error={error} />}
    {success && <p role="status" className="text-emerald-200">{success}</p>}
    {operation && <ConfirmDialog title={operation.title} confirm={() => void run(operation)} cancel={() => setOperation(undefined)} />}
  </> };
}

function Users() {
  const [q, search] = useState("");
  const [page, change] = useState(1);
  const action = useMutation();
  const { user } = useSession();
  const load = useCallback((signal: AbortSignal) => {
    void action.revision;
    return admin.users(q, page, signal);
  }, [q, page, action.revision]);
  const { value, error } = useLoad(load, 220);

  return <>
    <label className="nl-label max-w-md">Search users
      <input className="nl-input" type="search" maxLength={200} value={q} onChange={(event) => { search(event.target.value); change(1); }} />
    </label>
    {action.notice}
    {error ? <Problem error={error} /> : !value ? <Loading>Loading users…</Loading> : <>
      {!value.items.length && <p role="status">No matching users.</p>}
      <ul className="space-y-3">{value.items.map((row) => {
        const status = row.status;
        const mutations = status === "banned" ? [["Unban", "approved"]] : status === "pending_eligibility" || status === "authenticated" ?
          [["Approve", "approved"], ["Ban", "banned"]] : [["Revoke approval", "pending_eligibility"], ["Ban", "banned"]];
        return <li className="nl-panel flex flex-wrap items-center justify-between gap-3" key={row.id}>
          <div className="min-w-0">
            <p className="break-words font-semibold">{row.fullName}</p>
            <p className="break-all text-sm text-white/70">{row.email}</p>
            <p className="text-sm capitalize text-[#C8A45D]">{status.replaceAll("_", " ")}</p>
          </div>
          {row.id !== user?.id && <div className="flex flex-wrap gap-2">{mutations.map(([label, next]) =>
            <button key={next} className="nl-button" disabled={action.busy} onClick={() => action.confirm({
              title: label + " for " + row.email + "?",
              run: () => admin.status(row.id, next), message: "Account status updated.",
            })}>{label}</button>)}</div>}
        </li>;
      })}</ul>
      <Pagination result={value} change={change} />
    </>}
  </>;
}

function Eligibility() {
  const action = useMutation();
  const load = useCallback((signal: AbortSignal) => {
    void action.revision;
    return admin.eligible(signal);
  }, [action.revision]);
  const { value, error } = useLoad(load);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await action.run({ title: "", run: () => admin.allow(email.trim(), note.trim()), message: "Google eligibility saved." })) {
      setEmail(""); setNote("");
    }
  }

  return <>
    <p className="text-sm text-white/75">Removing eligibility leaves existing approvals in place.
      To revoke an approval, use <Link className="text-[#C8A45D] underline" to="/admin?tab=users">Users</Link>.</p>
    <form className="nl-panel grid gap-3 sm:grid-cols-2" onSubmit={(event) => void submit(event)}>
      <label className="nl-label">Google account email<input className="nl-input" type="email" maxLength={320} required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label className="nl-label">Note (optional)<input className="nl-input" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} /></label>
      <button className="nl-button justify-self-start" disabled={action.busy}>Add eligible account</button>
    </form>
    {action.notice}
    {error ? <Problem error={error} /> : !value ? <Loading /> : <>
      {!value.items.length && <p role="status">No eligible accounts.</p>}
      <ul className="space-y-2">{value.items.map((item) => <li className="nl-panel flex flex-wrap items-center justify-between gap-2" key={item.id}>
        <div className="min-w-0"><p className="break-all font-semibold">{item.email}</p>{item.note && <p className="break-words text-sm text-white/75">{item.note}</p>}</div>
        <button className="nl-button" disabled={action.busy} onClick={() => action.confirm({
          title: "Remove eligibility for " + item.email + "?",
          run: () => admin.remove(item.email), message: "Google eligibility removed.",
        })}>Remove</button>
      </li>)}</ul>
    </>}
  </>;
}

function Resources() {
  const action = useMutation();
  const [q, search] = useState("");
  const [page, change] = useState(1);
  const load = useCallback((signal: AbortSignal) => {
    void action.revision;
    return admin.resources(q, page, signal);
  }, [q, page, action.revision]);
  const { value, error } = useLoad(load, 220);

  return <>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <label className="nl-label max-w-md flex-1">Search resources
        <input className="nl-input" type="search" maxLength={200} value={q} onChange={(event) => { search(event.target.value); change(1); }} />
      </label>
      <button className="nl-button" disabled={action.busy} onClick={() => action.confirm({
        title: "Bulk publish all distribution-rights-cleared videos? Unverified videos remain unpublished.",
        run: () => admin.bulkPublishVideos(),
        message: "Bulk publication check completed for rights-cleared videos.",
      })}>Bulk publish cleared videos</button>
    </div>
    {action.notice}
    {error ? <Problem error={error} /> : !value ? <Loading /> : <>
      {!value.items.length && <p role="status">No matching resources.</p>}
      <ul className="grid gap-3 lg:grid-cols-2">{value.items.map((item) => {
        const title = item.japanese_title || item.english_title || item.public_resource_code;
        return <li key={item.public_resource_code} className="nl-panel space-y-2">
          <p className="break-words font-semibold">{title}</p>
          <p className="break-all text-xs text-white/70">{item.public_resource_code}</p>
          <p className="text-sm">Review · {item.review_status.replaceAll("_", " ")}</p>
          <p className="text-sm">{item.is_published ? "Published" : "Unpublished"} · {item.publication_eligible ? "Eligible" : "Ineligible"}</p>
          {item.resource_type === "pdf" && <p className="text-sm">PDF · {item.pdf_open_status || "Open status unavailable"}
            {item.repair_on_open && " · Repair on open"}{item.has_open_error && " · Open error flagged"}</p>}
          <div className="flex flex-wrap gap-2">
            <Link className="nl-button" to={`/resources/${encodeURIComponent(item.public_resource_code)}/${item.resource_type === "pdf" ? "read" : "watch"}`}>
              {item.is_published ? (item.resource_type === "pdf" ? "Read" : "Watch") : "Admin preview"}
            </Link>
            {(item.is_published || item.publication_eligible) && <button className="nl-button" disabled={action.busy} onClick={() => action.confirm({
              title: (item.is_published ? "Unpublish " : "Publish ") + item.public_resource_code + "?",
              run: () => admin.publish(item.public_resource_code, !item.is_published), message: "Publication state updated.",
            })}>{item.is_published ? "Unpublish" : "Publish"}</button>}
          </div>
        </li>;
      })}</ul>
      <Pagination result={value} change={change} />
    </>}
  </>;
}

function Registrations() {
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [page, change] = useState(1);
  const [note, setNote] = useState("");
  const action = useMutation();
  const { user } = useSession();
  const load = useCallback((signal: AbortSignal) => {
    void action.revision;
    return admin.registrations(status, q, page, signal);
  }, [status, q, page, action.revision]);
  const { value, error } = useLoad(load, 220);

  return <>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="nl-label">Filter status
        <select className="nl-input" value={status} onChange={(e) => { setStatus(e.target.value); change(1); }}>
          <option value="all">All</option>
          <option value="pending_review">Pending review</option>
          <option value="correction_requested">Correction requested</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </label>
      <label className="nl-label">Search registrations
        <input className="nl-input" type="search" maxLength={200} value={q} onChange={(e) => { setQ(e.target.value); change(1); }} placeholder="Email, name, or last 4" />
      </label>
      <label className="nl-label">Review note (optional)
        <input className="nl-input" type="text" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason for reject / correction" />
      </label>
    </div>
    {action.notice}
    {error ? <Problem error={error} /> : !value ? <Loading>Loading registrations…</Loading> : <>
      {!value.items.length && <p role="status">No matching registrations.</p>}
      <ul className="space-y-3">{value.items.map((row) => {
        const isDuplicate = row.validationReason === "duplicate_nic";
        const isBanned = row.userStatus === "banned";
        return <li key={row.id} className="nl-panel flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="break-words font-semibold">{row.fullName}</p>
            <p className="break-all text-sm text-white/70">{row.email}</p>
            <p className="text-sm text-[#C8A45D]">
              {row.validationStatus.replaceAll("_", " ")} · {row.approvalMethod ? row.approvalMethod.replaceAll("_", " ") : "unapproved"}
            </p>
            <p className="text-xs text-white/75">
              NIC: {maskNicDisplay(row.nicLast4, row.nicFormat)} · Reason: {formatValidationReason(row.validationReason)}
            </p>
            <p className="text-xs text-white/60">
              Submitted: {new Date(row.submittedAt).toLocaleString("en", { timeZone: "Asia/Tokyo", timeZoneName: "short" })}
            </p>
          </div>
          {row.userId !== user?.id && <div className="flex flex-wrap gap-2">
            {row.validationStatus !== "approved" && !isBanned && (
              <button
                className="nl-button"
                disabled={action.busy || isDuplicate}
                title={isDuplicate ? "Resolve duplicate NIC ownership conflict before approving" : undefined}
                onClick={() => action.confirm({
                  title: "Approve registration for " + row.email + "?",
                  run: () => admin.reviewRegistration(row.userId, "approve", note.trim() || undefined),
                  message: "Registration approved.",
                })}
              >
                Approve
              </button>
            )}
            {row.validationStatus !== "correction_requested" && (
              <button
                className="nl-button"
                disabled={action.busy}
                onClick={() => action.confirm({
                  title: "Request correction from " + row.email + "?",
                  run: () => admin.reviewRegistration(row.userId, "request_correction", note.trim() || undefined),
                  message: "Correction requested.",
                })}
              >
                Request correction
              </button>
            )}
            {row.validationStatus !== "rejected" && (
              <button
                className="nl-button"
                disabled={action.busy}
                onClick={() => action.confirm({
                  title: "Reject registration for " + row.email + "?",
                  run: () => admin.reviewRegistration(row.userId, "reject", note.trim() || undefined),
                  message: "Registration rejected.",
                })}
              >
                Reject
              </button>
            )}
            <button
              className="nl-button"
              disabled={action.busy}
              onClick={() => action.confirm({
                title: (isBanned ? "Unban " : "Ban ") + row.email + "?",
                run: () => admin.status(row.userId, isBanned ? "approved" : "banned"),
                message: isBanned ? "Account unbanned." : "Account banned.",
              })}
            >
              {isBanned ? "Unban" : "Ban"}
            </button>
          </div>}
        </li>;
      })}</ul>
      <Pagination result={value} change={change} />
    </>}
  </>;
}

function Audit() {
  const [page, change] = useState(1);
  const load = useCallback((signal: AbortSignal) => admin.audit(page, signal), [page]);
  const { value, error } = useLoad(load);
  if (error) return <Problem error={error} />;
  if (!value) return <Loading />;
  return <>
    {!value.items.length && <p role="status">No audit events yet.</p>}
    <ul className="space-y-2">{value.items.map((event) => <li key={event.id} className="nl-panel grid gap-1 sm:grid-cols-3">
      <p className="break-all font-semibold">{event.action}</p>
      <p className="break-all text-sm text-white/75">{event.resource || "—"}</p>
      <time dateTime={event.createdAt} className="text-sm text-white/75">{new Date(event.createdAt).toLocaleString("en", { timeZone: "Asia/Tokyo", timeZoneName: "short" })}</time>
    </li>)}</ul>
    <Pagination result={value} change={change} />
  </>;
}

function ControlPanel() {
  const [params] = useSearchParams();
  const current = tabs.find(([tab]) => tab === params.get("tab"))?.[0] ?? "overview";
  const section = { overview: Dashboard, registrations: Registrations, users: Users, eligibility: Eligibility, resources: Resources, audit: Audit };
  const Screen = section[current];

  return <PageFrame title="Admin control panel">
    <nav aria-label="Admin sections" className="flex flex-wrap gap-2">
      {tabs.map(([tab, name]) => <Link key={tab} className="nl-button aria-[current=page]:bg-[#C8A45D]/20"
        aria-current={tab === current ? "page" : undefined} to={"/admin?tab=" + tab}>{name}</Link>)}
    </nav>
    <h2 className="text-lg font-semibold">{tabs.find(([tab]) => tab === current)?.[1]}</h2>
    <Screen />
  </PageFrame>;
}

export default function AdminPage() {
  return <RequireAccount admin><ControlPanel /></RequireAccount>;
}
