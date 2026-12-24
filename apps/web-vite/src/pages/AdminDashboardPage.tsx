import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bug,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  FileText,
  Layers,
  Play,
  ShieldCheck,
  Undo2,
  Users as UsersIcon,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  admin,
  adminExtra,
  type BugReportStatus,
  type ResourceSubmission,
} from "@/lib/api";
import { levelLabel } from "@/lib/levels";
import { formatValidationReason, maskNicDisplay } from "@/lib/nic";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { Loading, PageFrame, Pagination, Problem, RequireAccount } from "@/components/PageFrame";

const tabs = [
  ["overview", "Overview"],
  ["review", "Review queue"],
  ["bugs", "Bug reports"],
  ["resources", "Resources"],
  ["registrations", "Registrations"],
  ["users", "Users"],
  ["eligibility", "Google eligibility"],
  ["audit", "Audit history"],
] as const;

function ConfirmDialog({
  title,
  confirm,
  cancel,
}: {
  title: string;
  confirm: () => void;
  cancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      if (element?.open) element.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-action"
      onCancel={cancel}
      className="nl-panel fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md space-y-4 backdrop:bg-black/80"
    >
      <h3 id="confirm-action" className="font-display text-lg font-bold text-[#F8F4EA]">
        {title}
      </h3>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="nl-btn-primary" onClick={confirm}>
          Confirm
        </button>
        <button type="button" className="nl-btn-outline" autoFocus onClick={cancel}>
          Cancel
        </button>
      </div>
    </dialog>
  );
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
    } finally {
      setBusy(false);
    }
  }

  return {
    revision,
    busy,
    run,
    confirm: setOperation,
    notice: (
      <>
        {error && <Problem error={error} />}
        {success && (
          <p role="status" className="rounded-xl border border-emerald-500/30 bg-[#141414] p-3 text-sm text-emerald-300">
            {success}
          </p>
        )}
        {operation && (
          <ConfirmDialog
            title={operation.title}
            confirm={() => void run(operation)}
            cancel={() => setOperation(undefined)}
          />
        )}
      </>
    ),
  };
}

function Dashboard() {
  const { value: stats, error } = useLoad(admin.statistics);
  const loadPendingSubs = useCallback(
    (signal: AbortSignal) => adminExtra.submissions("pending_review", 1, 5, signal),
    [],
  );
  const { value: pendingSubs } = useLoad(loadPendingSubs);
  const loadOpenBugs = useCallback(
    (signal: AbortSignal) => adminExtra.bugReports("open", 1, 5, signal),
    [],
  );
  const { value: openBugs } = useLoad(loadOpenBugs);

  if (error) return <Problem error={error} />;
  if (!stats) return <Loading>Loading statistics…</Loading>;

  const reviewCount = pendingSubs?.total ?? 0;
  const bugCount = openBugs?.total ?? 0;

  return (
    <div className="space-y-6">
      {/* Management menu matching 25-Admin-Overview */}
      <ul className="divide-y divide-[#F8F4EA]/10 border-b border-[#F8F4EA]/10">
        <li>
          <Link to="/admin?tab=resources" className="nl-row">
            <span className="flex items-center gap-3.5">
              <Layers className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
              <span className="text-base font-medium text-[#F8F4EA]">Resources</span>
            </span>
            <ChevronRight className="h-5 w-5 text-[#BEBAB5]" aria-hidden="true" />
          </Link>
        </li>
        <li>
          <Link to="/admin?tab=review" className="nl-row">
            <span className="flex items-center gap-3.5">
              <ClipboardCheck className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
              <span className="text-base font-medium text-[#F8F4EA]">Review queue</span>
            </span>
            <span className="flex items-center gap-2">
              {reviewCount > 0 && (
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#C81028] px-1.5 text-xs font-bold text-white">
                  {reviewCount}
                </span>
              )}
              <ChevronRight className="h-5 w-5 text-[#BEBAB5]" aria-hidden="true" />
            </span>
          </Link>
        </li>
        <li>
          <Link to="/admin?tab=bugs" className="nl-row">
            <span className="flex items-center gap-3.5">
              <Bug className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
              <span className="text-base font-medium text-[#F8F4EA]">Bug reports</span>
            </span>
            <span className="flex items-center gap-2">
              {bugCount > 0 && (
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#C81028] px-1.5 text-xs font-bold text-white">
                  {bugCount}
                </span>
              )}
              <ChevronRight className="h-5 w-5 text-[#BEBAB5]" aria-hidden="true" />
            </span>
          </Link>
        </li>
        <li>
          <Link to="/admin?tab=users" className="nl-row">
            <span className="flex items-center gap-3.5">
              <UsersIcon className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
              <span className="text-base font-medium text-[#F8F4EA]">Users</span>
            </span>
            <ChevronRight className="h-5 w-5 text-[#BEBAB5]" aria-hidden="true" />
          </Link>
        </li>
        <li>
          <Link to="/admin?tab=registrations" className="nl-row">
            <span className="flex items-center gap-3.5">
              <ShieldCheck className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
              <span className="text-base font-medium text-[#F8F4EA]">NIC Registrations</span>
            </span>
            <ChevronRight className="h-5 w-5 text-[#BEBAB5]" aria-hidden="true" />
          </Link>
        </li>
      </ul>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Total users", stats.totalUsers],
          ["Approved accounts", stats.approvedUsers],
          ["Published resources", stats.resources.published],
          ["Total resources", stats.resources.total],
        ].map(([label, number]) => (
          <dl key={String(label)} className="nl-panel">
            <dt className="text-xs text-[#BEBAB5]">{label}</dt>
            <dd className="font-display mt-1 text-2xl font-bold text-[#F1C66D]">
              {Number(number).toLocaleString("en")}
            </dd>
          </dl>
        ))}
      </div>

      {/* Recent activity */}
      <section className="space-y-2">
        <h3 className="font-display text-xl font-bold text-[#F8F4EA]">Recent activity</h3>
        {(pendingSubs?.items.length ?? 0) === 0 && (openBugs?.items.length ?? 0) === 0 ? (
          <p className="text-sm text-[#BEBAB5]">No pending submissions or open bug reports.</p>
        ) : (
          <ul className="divide-y divide-[#F8F4EA]/10">
            {pendingSubs?.items.slice(0, 2).map((s) => (
              <li key={s.id} className="py-3">
                <Link to="/admin?tab=review" className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#F8F4EA]">Submission received</p>
                    <p className="text-sm text-[#BEBAB5]">
                      {s.title} · {levelLabel(s.jlptLevel)}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-[#BEBAB5]" aria-hidden="true" />
                </Link>
              </li>
            ))}
            {openBugs?.items.slice(0, 2).map((b) => (
              <li key={b.id} className="py-3">
                <Link to="/admin?tab=bugs" className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#F8F4EA]">Bug report opened</p>
                    <p className="text-sm text-[#BEBAB5]">
                      {b.resourceTitle || b.resourceCode} · {b.issueType.replaceAll("_", " ")}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-[#BEBAB5]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link to="/" className="nl-btn-outline w-full">
        <Undo2 className="h-4 w-4" aria-hidden="true" />
        <span>Back to learning</span>
      </Link>
    </div>
  );
}

function SubmissionReviewQueue() {
  const [status, setStatus] = useState("pending_review");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ResourceSubmission | null>(null);
  const [rightsVerified, setRightsVerified] = useState(false);
  const [metadataChecked, setMetadataChecked] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const action = useMutation();

  const load = useCallback(
    (signal: AbortSignal) => {
      void action.revision;
      return adminExtra.submissions(status, page, 20, signal);
    },
    [status, page, action.revision],
  );
  const { value, error } = useLoad(load);

  function openItem(item: ResourceSubmission) {
    setSelected(item);
    setRightsVerified(false);
    setMetadataChecked(false);
    setReviewNote("");
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["pending_review", "Pending"],
            ["approved", "Approved"],
            ["rejected", "Rejected"],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            aria-pressed={status === val}
            onClick={() => {
              setStatus(val);
              setSelected(null);
              setPage(1);
            }}
            className={`min-h-11 rounded-xl border text-sm font-semibold ${
              status === val
                ? "border-[#C81028] bg-[#C81028] text-white"
                : "border-[#F8F4EA]/15 bg-[#141414] text-[#BEBAB5]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {action.notice}

      {selected ? (
        <div className="nl-panel space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-[#F8F4EA]">{selected.title}</h3>
              <p className="text-sm text-[#BEBAB5]">
                {selected.resourceType === "video" ? "Video" : "PDF"} · {levelLabel(selected.jlptLevel)}
              </p>
            </div>
            <button type="button" className="nl-button" onClick={() => setSelected(null)}>
              Back to list
            </button>
          </div>

          <dl className="divide-y divide-[#F8F4EA]/10 text-sm">
            {selected.collectionName && (
              <div className="flex justify-between py-2">
                <dt className="text-[#BEBAB5]">Collection</dt>
                <dd className="font-medium text-[#F8F4EA]">{selected.collectionName}</dd>
              </div>
            )}
            {selected.subjectName && (
              <div className="flex justify-between py-2">
                <dt className="text-[#BEBAB5]">Subject</dt>
                <dd className="font-medium text-[#F8F4EA]">{selected.subjectName}</dd>
              </div>
            )}
            <div className="flex justify-between py-2">
              <dt className="text-[#BEBAB5]">File</dt>
              <dd className="font-medium text-[#F8F4EA]">{selected.filename}</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#BEBAB5]">Upload status</dt>
              <dd className="font-medium text-[#F1C66D]">
                {selected.uploadStatus === "uploaded"
                  ? "Uploaded"
                  : selected.uploadStatus === "pending_upload"
                    ? "Pending upload"
                    : "Upload failed"}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#BEBAB5]">Source / Rights</dt>
              <dd className="font-medium text-[#F8F4EA]">{selected.sourceRights}</dd>
            </div>
          </dl>

          {selected.uploadStatus === "uploaded" && (
            <button
              type="button"
              className="nl-btn-outline w-full"
              onClick={async () => {
                try {
                  const preview = await adminExtra.fetchSubmissionPreviewUrl(selected.id);
                  window.open(preview.url, "_blank", "noopener,noreferrer");
                } catch {
                  // Ignore preview open error; user sees no tab
                }
              }}
            >
              Preview uploaded file
            </button>
          )}

          <div className="space-y-2 pt-1">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[#F8F4EA]">
              <input
                type="checkbox"
                checked={rightsVerified}
                onChange={(e) => setRightsVerified(e.target.checked)}
                className="h-5 w-5 accent-[#C81028]"
              />
              <span>Rights verified</span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[#F8F4EA]">
              <input
                type="checkbox"
                checked={metadataChecked}
                onChange={(e) => setMetadataChecked(e.target.checked)}
                className="h-5 w-5 accent-[#C81028]"
              />
              <span>Metadata checked</span>
            </label>
          </div>

          <label className="nl-label">
            Review note
            <textarea
              rows={2}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="Add a review note (required when rejecting)"
              className="nl-input py-2"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={action.busy || !reviewNote.trim()}
              onClick={() =>
                void action.run({
                  title: "Reject submission?",
                  run: async () => {
                    await adminExtra.reviewSubmission(selected.id, "reject", reviewNote.trim());
                    setSelected(null);
                  },
                  message: "Submission rejected.",
                })
              }
              className="nl-btn-outline"
            >
              Reject
            </button>
            <button
              type="button"
              disabled={action.busy || !rightsVerified || !metadataChecked || selected.uploadStatus !== "uploaded"}
              onClick={() =>
                void action.run({
                  title: "Approve submission?",
                  run: async () => {
                    await adminExtra.reviewSubmission(selected.id, "approve", reviewNote.trim() || null);
                    setSelected(null);
                  },
                  message: "Submission approved (remains unpublished until explicitly published).",
                })
              }
              className="nl-btn-primary"
            >
              Approve
            </button>
          </div>

          <p className="text-center text-xs text-[#BEBAB5]">
            Approval does not publish this file.
          </p>
        </div>
      ) : error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading review queue…</Loading>
      ) : value.items.length === 0 ? (
        <p className="nl-panel text-center text-sm text-[#BEBAB5]">
          No submissions in this queue.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-[#F8F4EA]/10">
            {value.items.map((sub) => (
              <li key={sub.id} className="py-3">
                <button
                  type="button"
                  onClick={() => openItem(sub)}
                  className="flex w-full items-center justify-between gap-3 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {sub.resourceType === "video" ? (
                      <Play className="h-5 w-5 shrink-0 text-[#C81028]" aria-hidden="true" />
                    ) : (
                      <FileText className="h-5 w-5 shrink-0 text-[#F1C66D]" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="font-display truncate text-base font-bold text-[#F8F4EA]">
                        {sub.title}
                      </p>
                      <p className="text-sm text-[#BEBAB5]">
                        {sub.resourceType === "video" ? "Video" : "PDF"} · {levelLabel(sub.jlptLevel)}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <Pagination result={value} change={setPage} />
        </>
      )}
    </div>
  );
}

function BugReportsQueue() {
  const [status, setStatus] = useState<BugReportStatus>("open");
  const [issueType, setIssueType] = useState<string>("all");
  const [adminNote, setAdminNote] = useState<string>("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const action = useMutation();

  const load = useCallback(
    (signal: AbortSignal) => {
      void action.revision;
      return adminExtra.bugReports(status, page, 20, signal, issueType);
    },
    [status, issueType, page, action.revision],
  );
  const { value, error } = useLoad(load);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 overflow-hidden rounded-xl border border-[#F8F4EA]/15 bg-[#141414]">
        {(
          [
            ["open", "Open"],
            ["in_progress", "In progress"],
            ["resolved", "Resolved"],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            aria-pressed={status === val}
            onClick={() => {
              setStatus(val);
              setPage(1);
            }}
            className={`min-h-11 text-sm font-semibold ${
              status === val ? "bg-[#C81028] text-white" : "text-[#BEBAB5]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="nl-label max-w-xs">
        Issue category
        <select
          className="nl-input"
          value={issueType}
          onChange={(e) => {
            setIssueType(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All categories</option>
          <option value="video_wont_play">Video won't play</option>
          <option value="pdf_wont_open">PDF won't open</option>
          <option value="audio_missing">Audio issue</option>
          <option value="buffering">Buffering</option>
          <option value="wrong_or_missing_file">Wrong or missing file</option>
          <option value="unreadable_page">Unreadable page</option>
          <option value="other">Other</option>
        </select>
      </label>

      {action.notice}

      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading bug reports…</Loading>
      ) : value.items.length === 0 ? (
        <p className="nl-panel text-center text-sm text-[#BEBAB5]">
          No {status.replace("_", " ")} bug reports.
        </p>
      ) : (
        <>
          <ul className="space-y-3">
            {value.items.map((rep) => {
              const isOpen = expandedId === rep.id;
              return (
                <li
                  key={rep.id}
                  className={`nl-panel space-y-3 ${isOpen ? "border-[#C81028]/60" : ""}`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedId(isOpen ? null : rep.id)}
                    className="flex w-full items-center justify-between gap-3 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {rep.resourceType === "pdf" ? (
                        <FileText className="h-5 w-5 shrink-0 text-[#F1C66D]" aria-hidden="true" />
                      ) : (
                        <Play className="h-5 w-5 shrink-0 text-[#F1C66D]" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-[#F8F4EA]">
                          {rep.issueType.replaceAll("_", " ")}
                        </p>
                        <p className="truncate text-sm text-[#BEBAB5]">
                          {rep.resourceTitle || rep.resourceCode} · {levelLabel(rep.resourceLevel)}
                        </p>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="space-y-3 border-t border-[#F8F4EA]/10 pt-3">
                      <p className="text-sm text-[#F8F4EA]">{rep.details}</p>
                      {(rep.playbackTimeSeconds !== null || rep.pdfPage !== null) && (
                        <p className="text-xs text-[#F1C66D]">
                          {rep.playbackTimeSeconds !== null &&
                            `Playback time: ${Math.floor(rep.playbackTimeSeconds / 60)}:${String(rep.playbackTimeSeconds % 60).padStart(2, "0")}`}
                          {rep.pdfPage !== null && `PDF Page: ${rep.pdfPage}`}
                        </p>
                      )}
                      <label className="nl-label">
                        Admin note (optional)
                        <input
                          type="text"
                          maxLength={500}
                          value={adminNote}
                          onChange={(e) => setAdminNote(e.target.value)}
                          placeholder="Resolution or investigation note"
                          className="nl-input"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        {rep.status === "open" && (
                          <button
                            type="button"
                            disabled={action.busy}
                            onClick={() =>
                              void action.run({
                                title: "",
                                run: () => adminExtra.updateBugReport(rep.id, "in_progress", adminNote.trim() || null),
                                message: "Bug report moved to In progress.",
                              })
                            }
                            className="nl-btn-primary"
                          >
                            Start review
                          </button>
                        )}
                        {rep.status !== "resolved" && (
                          <button
                            type="button"
                            disabled={action.busy}
                            onClick={() =>
                              void action.run({
                                title: "",
                                run: () => adminExtra.updateBugReport(rep.id, "resolved", adminNote.trim() || null),
                                message: "Bug report marked resolved.",
                              })
                            }
                            className="nl-btn-outline"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            <span>Resolve</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <Pagination result={value} change={setPage} />
        </>
      )}
    </div>
  );
}

function Users() {
  const [q, search] = useState("");
  const [page, change] = useState(1);
  const action = useMutation();
  const { user } = useSession();
  const load = useCallback(
    (signal: AbortSignal) => {
      void action.revision;
      return admin.users(q, page, signal);
    },
    [q, page, action.revision],
  );
  const { value, error } = useLoad(load, 220);

  return (
    <>
      <label className="nl-label max-w-md">
        Search users
        <input
          className="nl-input"
          type="search"
          maxLength={200}
          value={q}
          onChange={(event) => {
            search(event.target.value);
            change(1);
          }}
        />
      </label>
      {action.notice}
      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading users…</Loading>
      ) : (
        <>
          {!value.items.length && <p role="status">No matching users.</p>}
          <ul className="space-y-3">
            {value.items.map((row) => {
              const status = row.status;
              const mutations =
                status === "banned"
                  ? [["Unban", "approved"]]
                  : status === "pending_eligibility" || status === "authenticated"
                    ? [
                        ["Approve", "approved"],
                        ["Ban", "banned"],
                      ]
                    : [
                        ["Revoke approval", "pending_eligibility"],
                        ["Ban", "banned"],
                      ];
              return (
                <li
                  className="nl-panel flex flex-wrap items-center justify-between gap-3"
                  key={row.id}
                >
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{row.fullName}</p>
                    <p className="break-all text-sm text-[#BEBAB5]">{row.email}</p>
                    <p className="text-sm capitalize text-[#F1C66D]">
                      {status.replaceAll("_", " ")}
                    </p>
                  </div>
                  {row.id !== user?.id && (
                    <div className="flex flex-wrap gap-2">
                      {mutations.map(([label, next]) => (
                        <button
                          key={next}
                          type="button"
                          className="nl-button"
                          disabled={action.busy}
                          onClick={() =>
                            action.confirm({
                              title: label + " for " + row.email + "?",
                              run: () => admin.status(row.id, next),
                              message: "Account status updated.",
                            })
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <Pagination result={value} change={change} />
        </>
      )}
    </>
  );
}

function Eligibility() {
  const action = useMutation();
  const load = useCallback(
    (signal: AbortSignal) => {
      void action.revision;
      return admin.eligible(signal);
    },
    [action.revision],
  );
  const { value, error } = useLoad(load);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (
      await action.run({
        title: "",
        run: () => admin.allow(email.trim(), note.trim()),
        message: "Google eligibility saved.",
      })
    ) {
      setEmail("");
      setNote("");
    }
  }

  return (
    <>
      <p className="text-sm text-[#BEBAB5]">
        Removing eligibility leaves existing approvals in place. To revoke an approval, use{" "}
        <Link className="text-[#F1C66D] underline" to="/admin?tab=users">
          Users
        </Link>
        .
      </p>
      <form className="nl-panel grid gap-3 sm:grid-cols-2" onSubmit={(event) => void submit(event)}>
        <label className="nl-label">
          Google account email
          <input
            className="nl-input"
            type="email"
            maxLength={320}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="nl-label">
          Note (optional)
          <input
            className="nl-input"
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <button type="submit" className="nl-btn-primary justify-self-start" disabled={action.busy}>
          Add eligible account
        </button>
      </form>
      {action.notice}
      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading />
      ) : (
        <>
          {!value.items.length && <p role="status">No eligible accounts.</p>}
          <ul className="space-y-2">
            {value.items.map((item) => (
              <li
                className="nl-panel flex flex-wrap items-center justify-between gap-2"
                key={item.id}
              >
                <div className="min-w-0">
                  <p className="break-all font-semibold">{item.email}</p>
                  {item.note && <p className="break-words text-sm text-[#BEBAB5]">{item.note}</p>}
                </div>
                <button
                  type="button"
                  className="nl-button"
                  disabled={action.busy}
                  onClick={() =>
                    action.confirm({
                      title: "Remove eligibility for " + item.email + "?",
                      run: () => admin.remove(item.email),
                      message: "Google eligibility removed.",
                    })
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Resources() {
  const action = useMutation();
  const [q, search] = useState("");
  const [page, change] = useState(1);
  const load = useCallback(
    (signal: AbortSignal) => {
      void action.revision;
      return admin.resources(q, page, signal);
    },
    [q, page, action.revision],
  );
  const { value, error } = useLoad(load, 220);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="nl-label max-w-md flex-1">
          Search resources
          <input
            className="nl-input"
            type="search"
            maxLength={200}
            value={q}
            onChange={(event) => {
              search(event.target.value);
              change(1);
            }}
          />
        </label>
        <button
          type="button"
          className="nl-btn-primary"
          disabled={action.busy}
          onClick={() =>
            action.confirm({
              title:
                "Bulk publish all distribution-rights-cleared videos? Unverified videos remain unpublished.",
              run: () => admin.bulkPublishVideos(),
              message: "Bulk publication check completed for rights-cleared videos.",
            })
          }
        >
          Bulk publish cleared videos
        </button>
      </div>
      {action.notice}
      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading />
      ) : (
        <>
          {!value.items.length && <p role="status">No matching resources.</p>}
          <ul className="grid gap-3 lg:grid-cols-2">
            {value.items.map((item) => {
              const title =
                item.japanese_title || item.english_title || item.public_resource_code;
              return (
                <li key={item.public_resource_code} className="nl-panel space-y-2">
                  <p className="break-words font-semibold">{title}</p>
                  <p className="break-all text-xs text-[#BEBAB5]">{item.public_resource_code}</p>
                  <p className="text-sm text-[#BEBAB5]">
                    Review · {item.review_status.replaceAll("_", " ")}
                  </p>
                  <p className="text-sm">
                    {item.is_published ? "Published" : "Unpublished"} ·{" "}
                    {item.publication_eligible ? "Eligible" : "Ineligible"}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      className="nl-button"
                      to={`/${item.resource_type === "pdf" ? "pdf" : "videos"}/${encodeURIComponent(item.public_resource_code)}`}
                    >
                      {item.is_published
                        ? item.resource_type === "pdf"
                          ? "Read"
                          : "Watch"
                        : "Admin preview"}
                    </Link>
                    {(item.is_published || item.publication_eligible) && (
                      <button
                        type="button"
                        className="nl-button"
                        disabled={action.busy}
                        onClick={() =>
                          action.confirm({
                            title:
                              (item.is_published ? "Unpublish " : "Publish ") +
                              item.public_resource_code +
                              "?",
                            run: () =>
                              admin.publish(item.public_resource_code, !item.is_published),
                            message: "Publication state updated.",
                          })
                        }
                      >
                        {item.is_published ? "Unpublish" : "Publish"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <Pagination result={value} change={change} />
        </>
      )}
    </>
  );
}

function Registrations() {
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [page, change] = useState(1);
  const [note, setNote] = useState("");
  const action = useMutation();
  const { user } = useSession();
  const load = useCallback(
    (signal: AbortSignal) => {
      void action.revision;
      return admin.registrations(status, q, page, signal);
    },
    [status, q, page, action.revision],
  );
  const { value, error } = useLoad(load, 220);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="nl-label">
          Filter status
          <select
            className="nl-input"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              change(1);
            }}
          >
            <option value="all">All</option>
            <option value="pending_review">Pending review</option>
            <option value="correction_requested">Correction requested</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
        <label className="nl-label">
          Search registrations
          <input
            className="nl-input"
            type="search"
            maxLength={200}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              change(1);
            }}
            placeholder="Email, name, or last 4"
          />
        </label>
        <label className="nl-label">
          Review note (optional)
          <input
            className="nl-input"
            type="text"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reason for reject / correction"
          />
        </label>
      </div>
      {action.notice}
      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading registrations…</Loading>
      ) : (
        <>
          {!value.items.length && <p role="status">No matching registrations.</p>}
          <ul className="space-y-3">
            {value.items.map((row) => {
              const isDuplicate = row.validationReason === "duplicate_nic";
              const isBanned = row.userStatus === "banned";
              return (
                <li
                  key={row.id}
                  className="nl-panel flex flex-wrap items-start justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="break-words font-semibold">{row.fullName}</p>
                    <p className="break-all text-sm text-[#BEBAB5]">{row.email}</p>
                    <p className="text-sm text-[#F1C66D]">
                      {row.validationStatus.replaceAll("_", " ")} ·{" "}
                      {row.approvalMethod
                        ? row.approvalMethod.replaceAll("_", " ")
                        : "unapproved"}
                    </p>
                    <p className="text-xs text-[#BEBAB5]">
                      NIC: {maskNicDisplay(row.nicLast4, row.nicFormat)} · Reason:{" "}
                      {formatValidationReason(row.validationReason)}
                    </p>
                  </div>
                  {row.userId !== user?.id && (
                    <div className="flex flex-wrap gap-2">
                      {row.validationStatus !== "approved" && !isBanned && (
                        <button
                          type="button"
                          className="nl-btn-primary"
                          disabled={action.busy || isDuplicate}
                          onClick={() =>
                            action.confirm({
                              title: "Approve registration for " + row.email + "?",
                              run: () =>
                                admin.reviewRegistration(
                                  row.userId,
                                  "approve",
                                  note.trim() || undefined,
                                ),
                              message: "Registration approved.",
                            })
                          }
                        >
                          Approve
                        </button>
                      )}
                      {row.validationStatus !== "correction_requested" && (
                        <button
                          type="button"
                          className="nl-button"
                          disabled={action.busy}
                          onClick={() =>
                            action.confirm({
                              title: "Request correction from " + row.email + "?",
                              run: () =>
                                admin.reviewRegistration(
                                  row.userId,
                                  "request_correction",
                                  note.trim() || undefined,
                                ),
                              message: "Correction requested.",
                            })
                          }
                        >
                          Request correction
                        </button>
                      )}
                      {row.validationStatus !== "rejected" && (
                        <button
                          type="button"
                          className="nl-button"
                          disabled={action.busy}
                          onClick={() =>
                            action.confirm({
                              title: "Reject registration for " + row.email + "?",
                              run: () =>
                                admin.reviewRegistration(
                                  row.userId,
                                  "reject",
                                  note.trim() || undefined,
                                ),
                              message: "Registration rejected.",
                            })
                          }
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        className="nl-button"
                        disabled={action.busy}
                        onClick={() =>
                          action.confirm({
                            title: (isBanned ? "Unban " : "Ban ") + row.email + "?",
                            run: () =>
                              admin.status(row.userId, isBanned ? "approved" : "banned"),
                            message: isBanned ? "Account unbanned." : "Account banned.",
                          })
                        }
                      >
                        {isBanned ? "Unban" : "Ban"}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <Pagination result={value} change={change} />
        </>
      )}
    </>
  );
}

function Audit() {
  const [page, change] = useState(1);
  const load = useCallback((signal: AbortSignal) => admin.audit(page, signal), [page]);
  const { value, error } = useLoad(load);
  if (error) return <Problem error={error} />;
  if (!value) return <Loading />;
  return (
    <>
      {!value.items.length && <p role="status">No audit events yet.</p>}
      <ul className="space-y-2">
        {value.items.map((event) => (
          <li key={event.id} className="nl-panel grid gap-1 sm:grid-cols-3">
            <p className="break-all font-semibold">{event.action}</p>
            <p className="break-all text-sm text-[#BEBAB5]">{event.resource || "—"}</p>
            <time dateTime={event.createdAt} className="text-sm text-[#BEBAB5]">
              {new Date(event.createdAt).toLocaleString("en", {
                timeZone: "Asia/Tokyo",
                timeZoneName: "short",
              })}
            </time>
          </li>
        ))}
      </ul>
      <Pagination result={value} change={change} />
    </>
  );
}

function ControlPanel() {
  const [params] = useSearchParams();
  const current = tabs.find(([tab]) => tab === params.get("tab"))?.[0] ?? "overview";
  const section = {
    overview: Dashboard,
    review: SubmissionReviewQueue,
    bugs: BugReportsQueue,
    resources: Resources,
    registrations: Registrations,
    users: Users,
    eligibility: Eligibility,
    audit: Audit,
  };
  const Screen = section[current];
  const currentLabel = tabs.find(([tab]) => tab === current)?.[1] ?? "Overview";

  return (
    <PageFrame
      title={current === "overview" ? "Admin overview" : currentLabel}
      subtitle={current === "overview" ? "Management" : "Admin workspace"}
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo={current === "overview" ? "/profile" : "/admin"}
    >
      <nav aria-label="Admin sections" className="flex flex-wrap gap-2">
        {tabs.map(([tab, name]) => (
          <Link
            key={tab}
            className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              tab === current
                ? "border-[#C81028] bg-[#C81028] text-white"
                : "border-[#F8F4EA]/15 bg-[#141414] text-[#BEBAB5] hover:text-[#F8F4EA]"
            }`}
            aria-current={tab === current ? "page" : undefined}
            to={"/admin?tab=" + tab}
          >
            {name}
          </Link>
        ))}
      </nav>
      <Screen />
    </PageFrame>
  );
}

export default function AdminPage() {
  return (
    <RequireAccount admin>
      <ControlPanel />
    </RequireAccount>
  );
}
