import { useCallback, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  BarChart2,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  LogOut,
  MessageSquare,
  Play,
  RefreshCw,
  Settings,
  Shield,
  Upload,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Loading, PageFrame, Pagination, Problem, RequireAccount } from "@/components/PageFrame";
import { learner, resourceTitle, type ResourceSubmission } from "@/lib/api";
import { signOut } from "@/lib/auth";
import { levelLabel, resourceDetailPath, resourceThumbnail } from "@/lib/levels";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";

function ProfileHubInner() {
  const { user } = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (!user) return null;
  const approved = user.status === "approved" || user.status === "administrator";
  const isAdmin = user.role === "admin" && user.status === "administrator";
  const initial = user.fullName.trim().slice(0, 1).toUpperCase() || "L";

  async function handleSignOut() {
    setBusy(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } finally {
      setBusy(false);
    }
  }

  const menuRows = [
    ["/profile/bookmarks", "My bookmarks", Bookmark],
    ["/profile/progress", "Learning progress", BarChart2],
    ["/profile/history", "History", Clock],
    ["/profile/comments", "My comments", MessageSquare],
    ["/profile/submit", "Submit a resource", Upload],
    ["/profile/submissions", "My submissions", Layers],
    ["/profile/settings", "Account settings", Settings],
  ] as const;

  return (
    <PageFrame title="Profile" bannerImage="/images/japanese/nihongo-mori/hero.png">
      <div className="flex items-center gap-4 border-b border-[#F8F4EA]/10 pb-5">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full border-2 border-[#F1C66D] bg-[#141414] font-display text-2xl font-bold text-[#F1C66D]">
          {initial}
        </span>
        <div className="min-w-0">
          <h2 className="font-display truncate text-2xl font-bold text-[#F8F4EA]">
            {user.fullName}
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[#F1C66D]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {approved
                ? "Approved account"
                : user.status === "banned"
                  ? "Account suspended"
                  : "Pending approval"}
            </span>
          </p>
        </div>
      </div>

      {!approved && user.status !== "banned" && (
        <div className="nl-panel flex flex-wrap items-center justify-between gap-3 border-[#F1C66D]/35">
          <p className="text-sm text-[#BEBAB5]">
            Complete registration or wait for review to unlock full library access.
          </p>
          <Link to="/account" className="nl-btn-gold">
            Check status
          </Link>
        </div>
      )}

      <ul className="divide-y divide-[#F8F4EA]/10">
        {menuRows.map(([path, label, Icon]) => (
          <li key={path}>
            <Link to={path} className="nl-row">
              <span className="flex items-center gap-3.5">
                <Icon className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
                <span className="text-base font-medium text-[#F8F4EA]">{label}</span>
              </span>
              <ChevronRight className="h-5 w-5 text-[#BEBAB5]" aria-hidden="true" />
            </Link>
          </li>
        ))}
        {isAdmin && (
          <li>
            <Link to="/admin" className="nl-row">
              <span className="flex items-center gap-3.5">
                <Shield className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
                <span className="text-base font-semibold text-[#F1C66D]">Admin overview</span>
              </span>
              <ChevronRight className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
            </Link>
          </li>
        )}
      </ul>

      <button
        type="button"
        disabled={busy}
        onClick={() => void handleSignOut()}
        className="flex min-h-12 w-full items-center gap-3.5 border-t border-[#F8F4EA]/10 pt-4 text-left text-base font-semibold text-[#FF4D63] hover:opacity-85 disabled:opacity-50"
      >
        <LogOut className="h-5 w-5" aria-hidden="true" />
        <span>Sign out</span>
      </button>
    </PageFrame>
  );
}

export function ProfilePage() {
  return (
    <RequireAccount>
      <ProfileHubInner />
    </RequireAccount>
  );
}

function BookmarksInner() {
  const [filter, setFilter] = useState<"all" | "video" | "pdf">("all");
  const [page, setPage] = useState(1);

  const load = useCallback(
    (signal: AbortSignal) =>
      learner.bookmarks(filter === "all" ? undefined : filter, page, 20, signal),
    [filter, page],
  );
  const { value, error } = useLoad(load);

  return (
    <PageFrame
      title="My bookmarks"
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo="/profile"
    >
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["all", "All"],
            ["video", "Videos"],
            ["pdf", "PDFs"],
          ] as const
        ).map(([val, label]) => {
          const active = filter === val;
          return (
            <button
              key={val}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFilter(val);
                setPage(1);
              }}
              className={`min-h-11 rounded-full border text-sm font-semibold transition ${
                active
                  ? "border-[#C81028] bg-[#C81028] text-white"
                  : "border-[#F1C66D]/55 bg-transparent text-[#F8F4EA] hover:bg-[#141414]"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading bookmarks…</Loading>
      ) : value.items.length === 0 ? (
        <div className="nl-panel space-y-2 text-center">
          <p className="font-medium text-[#F8F4EA]">No bookmarks saved yet.</p>
          <p className="text-sm text-[#BEBAB5]">
            Open any video lesson or PDF and tap Bookmark to save it here.
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-[#F8F4EA]/10">
            {value.items.map(({ resource }) => {
              const isPdf = resource.resource_type === "pdf";
              return (
                <li key={resource.public_resource_code}>
                  <Link to={resourceDetailPath(resource)} className="nl-row">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={resourceThumbnail(resource)}
                        alt=""
                        loading="lazy"
                        className="h-14 w-24 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0">
                        <p className="font-display truncate text-base font-bold text-[#F8F4EA]">
                          {resourceTitle(resource)}
                        </p>
                        <p className="text-sm text-[#BEBAB5]">
                          {isPdf ? "PDF" : "Video"} · {levelLabel(resource.jlpt_level)}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <Pagination result={value} change={setPage} />
        </>
      )}
    </PageFrame>
  );
}

export function BookmarksPage() {
  return (
    <RequireAccount>
      <BookmarksInner />
    </RequireAccount>
  );
}

function formatDateGroup(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const itemDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((today - itemDay) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function HistoryInner() {
  const [page, setPage] = useState(1);
  const load = useCallback((signal: AbortSignal) => learner.history(page, 30, signal), [page]);
  const { value, error } = useLoad(load);

  const grouped = useMemo(() => {
    const groups = new Map<string, NonNullable<typeof value>["items"]>();
    for (const item of value?.items ?? []) {
      const label = formatDateGroup(item.state.lastOpenedAt);
      const list = groups.get(label) ?? [];
      list.push(item);
      groups.set(label, list);
    }
    return [...groups.entries()];
  }, [value]);

  return (
    <PageFrame
      title="History"
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo="/profile"
    >
      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading history…</Loading>
      ) : value.items.length === 0 ? (
        <div className="nl-panel text-center text-sm text-[#BEBAB5]">
          Your recently opened videos and PDFs will appear here.
        </div>
      ) : (
        <>
          <div className="space-y-5">
            {grouped.map(([day, items]) => (
              <section key={day} className="space-y-2">
                <h2 className="font-display text-lg font-bold text-[#F1C66D]">{day}</h2>
                <ul className="divide-y divide-[#F8F4EA]/10">
                  {items.map(({ state, resource }) => {
                    const isPdf = resource.resource_type === "pdf";
                    const statusLabel = state.isCompleted
                      ? "Completed"
                      : isPdf
                        ? `Page ${state.resumePage}`
                        : state.resumePositionSeconds > 0
                          ? `Resume ${Math.floor(state.resumePositionSeconds / 60)}:${String(state.resumePositionSeconds % 60).padStart(2, "0")}`
                          : "Opened";
                    return (
                      <li key={resource.public_resource_code}>
                        <Link to={resourceDetailPath(resource)} className="nl-row">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-[#141414]">
                              <img
                                src={resourceThumbnail(resource)}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute bottom-1 left-1 grid h-6 w-6 place-items-center rounded-full bg-black/75 text-[#F8F4EA]">
                                {isPdf ? (
                                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                )}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#F8F4EA]">
                                {resourceTitle(resource)}
                              </p>
                              <p className="truncate text-sm text-[#BEBAB5]">
                                {levelLabel(resource.jlpt_level)} · {isPdf ? "PDF" : "Video"} · {statusLabel}
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          <Pagination result={value} change={setPage} />
        </>
      )}
    </PageFrame>
  );
}

export function HistoryPage() {
  return (
    <RequireAccount>
      <HistoryInner />
    </RequireAccount>
  );
}

function ProgressInner() {
  const load = useCallback((signal: AbortSignal) => learner.progress(signal), []);
  const { value, error } = useLoad(load);

  const activeSubjects = (value?.bySubject ?? []).filter((s) => s.completed > 0);
  const firstNext = activeSubjects.find((s) => s.nextResourceCode)?.nextResourceCode;

  return (
    <PageFrame
      title="Learning Progress"
      subtitle="学習の進捗"
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo="/profile"
    >
      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading progress…</Loading>
      ) : (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="font-display text-xl font-bold text-[#F8F4EA]">By level</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {value.byLevel.map((lvl) => {
                const pct = lvl.total > 0 ? Math.round((lvl.completed / lvl.total) * 100) : 0;
                return (
                  <div key={lvl.level} className="nl-panel space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-lg font-bold text-[#F8F4EA]">
                        {levelLabel(lvl.level)}
                      </span>
                      <span className="text-sm font-semibold text-[#F1C66D]">{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#080808]">
                      <div className="h-full rounded-full bg-[#C81028]" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-xs text-[#BEBAB5]">
                      {lvl.completed} of {lvl.total} completed
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {activeSubjects.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-bold text-[#F8F4EA]">Active subjects</h2>
              <ul className="divide-y divide-[#F8F4EA]/10">
                {activeSubjects.map((sub) => {
                  const pct = sub.total > 0 ? Math.round((sub.completed / sub.total) * 100) : 0;
                  return (
                    <li key={`${sub.level}:${sub.collectionSlug}:${sub.subjectId}`} className="py-3">
                      <Link
                        to={`/videos?level=${sub.level}&collection=${encodeURIComponent(sub.collectionSlug)}&subject=${encodeURIComponent(sub.subjectId)}`}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs font-medium text-[#F1C66D]">
                            {levelLabel(sub.level)} / {sub.collectionTitle}
                          </p>
                          <p className="font-display truncate text-lg font-bold text-[#F8F4EA]">
                            {sub.subjectTitle}
                          </p>
                          <p className="text-xs text-[#BEBAB5]">
                            {sub.completed} of {sub.total} completed ({pct}%)
                          </p>
                        </div>
                        <ChevronRight className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {firstNext && (
            <Link to={`/videos/${encodeURIComponent(firstNext)}`} className="nl-btn-primary w-full">
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Continue learning</span>
            </Link>
          )}
        </div>
      )}
    </PageFrame>
  );
}

export function ProgressPage() {
  return (
    <RequireAccount>
      <ProgressInner />
    </RequireAccount>
  );
}

function MyCommentsInner() {
  const [page, setPage] = useState(1);
  const load = useCallback((signal: AbortSignal) => learner.myComments(page, 20, signal), [page]);
  const { value, error } = useLoad(load);

  return (
    <PageFrame
      title="My Comments"
      subtitle="私のコメント"
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo="/profile"
    >
      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading your comments…</Loading>
      ) : value.items.length === 0 ? (
        <div className="nl-panel text-center text-sm text-[#BEBAB5]">
          You have not posted any comments yet.
        </div>
      ) : (
        <>
          <ul className="divide-y divide-[#F8F4EA]/10">
            {value.items.map(({ comment, resource }) => (
              <li key={comment.id} className="py-4">
                <div className="flex items-start gap-3">
                  <img
                    src={resourceThumbnail(resource)}
                    alt=""
                    loading="lazy"
                    className="h-16 w-24 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-display truncate text-base font-bold text-[#F8F4EA]">
                      {resourceTitle(resource)}
                    </p>
                    <p className="text-xs text-[#BEBAB5]">
                      {new Date(comment.createdAt).toLocaleString()}
                    </p>
                    <p className="break-words text-sm text-[#F8F4EA]">“{comment.body}”</p>
                    <Link
                      to={resourceDetailPath(resource)}
                      className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-[#F1C66D] hover:underline"
                    >
                      <span>View discussion</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Pagination result={value} change={setPage} />
        </>
      )}
    </PageFrame>
  );
}

export function MyCommentsPage() {
  return (
    <RequireAccount>
      <MyCommentsInner />
    </RequireAccount>
  );
}

function AccountSettingsInner() {
  const { user, refresh } = useSession();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.fullName ?? "");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  if (!user) return null;
  const approved = user.status === "approved" || user.status === "administrator";
  const initial = user.fullName.trim().slice(0, 1).toUpperCase() || "L";

  async function saveName(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      await learner.updateName(name.trim());
      await refresh();
      setStatusMsg("Display name updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update display name.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRefreshStatus() {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      await refresh();
      setStatusMsg("Account status refreshed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refresh status.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <PageFrame
      title="Account Settings"
      subtitle="アカウント設定"
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo="/profile"
    >
      <div className="flex items-center gap-4 border-b border-[#F8F4EA]/10 pb-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full border-2 border-[#F1C66D] bg-[#141414] font-display text-2xl font-bold text-[#F1C66D]">
          {initial}
        </span>
        <div className="min-w-0">
          <p className="font-display truncate text-xl font-bold text-[#F8F4EA]">
            {user.fullName}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[#F1C66D]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{approved ? "Approved account" : "Pending approval"}</span>
          </p>
        </div>
      </div>

      <form onSubmit={(e) => void saveName(e)} className="space-y-4">
        <label className="nl-label">
          Display name
          <input
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="nl-input"
          />
        </label>

        <div className="nl-label">
          Sign-in method
          <div className="nl-input flex items-center justify-between text-sm text-[#F8F4EA]">
            <span>Google ({user.email})</span>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleRefreshStatus()}
          className="flex min-h-11 items-center gap-2 text-sm font-medium text-[#F1C66D] hover:underline"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Refresh status</span>
        </button>

        {error && (
          <p role="alert" className="text-sm text-[#FF4D63]">
            {error}
          </p>
        )}
        {statusMsg && (
          <p role="status" className="text-sm text-[#F1C66D]">
            {statusMsg}
          </p>
        )}

        <button type="submit" disabled={busy} className="nl-btn-primary w-full">
          {busy ? "Saving…" : "Save changes"}
        </button>
      </form>

      <div className="border-t border-[#F8F4EA]/10 pt-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSignOut()}
          className="flex min-h-11 items-center gap-2.5 text-sm font-medium text-[#FF4D63] hover:underline"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </PageFrame>
  );
}

export function AccountSettingsPage() {
  return (
    <RequireAccount>
      <AccountSettingsInner />
    </RequireAccount>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function SubmitResourceInner() {
  const navigate = useNavigate();
  const [resourceType, setResourceType] = useState<"video" | "pdf">("video");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState<"N1" | "N2" | "N3" | "N4" | "N5" | "other">("N1");
  const [collectionName, setCollectionName] = useState("Nihongo Mori");
  const [subjectName, setSubjectName] = useState("Grammar");
  const [description, setDescription] = useState("");
  const [sourceRights, setSourceRights] = useState("");
  const [permissionConfirmed, setPermissionConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [pendingSubmissionId, setPendingSubmissionId] = useState<string | null>(null);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [error, setError] = useState("");

  const loadCaps = useCallback((signal: AbortSignal) => learner.uploadCapabilities(signal), []);
  const caps = useLoad(loadCaps);

  function selectFile(chosen: File | null) {
    setError("");
    if (!chosen) {
      setFile(null);
      return;
    }
    const allowedMimes =
      resourceType === "video"
        ? ["video/mp4", "video/webm", "video/quicktime"]
        : ["application/pdf"];
    if (chosen.type && !allowedMimes.includes(chosen.type)) {
      setError(`Unsupported file format (${chosen.type}).`);
      setFile(null);
      return;
    }
    const maxBytes = resourceType === "video" ? 500 * 1024 * 1024 : 50 * 1024 * 1024;
    if (chosen.size <= 0 || chosen.size > maxBytes) {
      setError(`File exceeds maximum size (${resourceType === "video" ? "500 MB" : "50 MB"}).`);
      setFile(null);
      return;
    }
    setFile(chosen);
    setPendingSubmissionId(null);
    if (!title) {
      setTitle(chosen.name.replace(/\.[^.]+$/, ""));
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    selectFile(e.target.files?.[0] ?? null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (caps.value && !caps.value.available) {
      setError("File uploads are currently unavailable until storage is configured.");
      return;
    }
    if (!file) {
      setError(`Please choose a ${resourceType === "video" ? "video" : "PDF"} file.`);
      return;
    }
    if (!permissionConfirmed) {
      setError("Please confirm that you have permission to share this file.");
      return;
    }
    const controller = new AbortController();
    setAbortController(controller);
    setBusy(true);
    setError("");
    setUploadProgress(10);
    try {
      let submissionId = pendingSubmissionId;
      if (!submissionId) {
        const created = await learner.submitResource({
          resourceType,
          title: title.trim(),
          jlptLevel: level,
          collectionName: resourceType === "video" ? collectionName.trim() : null,
          subjectName: resourceType === "video" ? subjectName.trim() : null,
          description: resourceType === "pdf" ? description.trim() : null,
          sourceRights: sourceRights.trim(),
          permissionConfirmed: true,
          filename: file.name,
          mimeType: file.type || (resourceType === "pdf" ? "application/pdf" : "video/mp4"),
          sizeBytes: file.size || 1,
        });
        submissionId = created.submission.id;
        setPendingSubmissionId(submissionId);
      }

      setUploadProgress(30);
      const init = await learner.initSubmissionUpload(submissionId);
      setUploadProgress(55);
      await learner.uploadSubmissionFile(init.uploadUrl, file, controller.signal);
      setUploadProgress(85);
      await learner.completeSubmissionUpload(submissionId);
      setUploadProgress(100);
      navigate("/profile/submissions");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Upload cancelled. You can retry or choose another file.");
      } else {
        setError(err instanceof Error ? err.message : "Could not upload resource. Please retry.");
      }
    } finally {
      setBusy(false);
      setAbortController(null);
      setUploadProgress(null);
    }
  }

  function handleCancelUpload() {
    abortController?.abort();
  }

  return (
    <PageFrame
      title="Submit a resource"
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo="/profile"
    >
      <div className="flex flex-col items-center gap-1 text-center">
        <GraduationCap className="h-6 w-6 text-[#F1C66D]" aria-hidden="true" />
        <p className="text-sm text-[#BEBAB5]">
          Share your learning materials with the community.
        </p>
      </div>

      {/* Video | PDF toggle */}
      <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-[#F8F4EA]/15 bg-[#141414]">
        <button
          type="button"
          aria-pressed={resourceType === "video"}
          onClick={() => {
            setResourceType("video");
            setFile(null);
            setError("");
          }}
          className={`flex min-h-11 items-center justify-center gap-2 text-sm font-semibold ${
            resourceType === "video" ? "bg-[#C81028] text-white" : "text-[#BEBAB5]"
          }`}
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          <span>Video</span>
        </button>
        <button
          type="button"
          aria-pressed={resourceType === "pdf"}
          onClick={() => {
            setResourceType("pdf");
            setFile(null);
            setError("");
          }}
          className={`flex min-h-11 items-center justify-center gap-2 text-sm font-semibold ${
            resourceType === "pdf" ? "bg-[#C81028] text-white" : "text-[#BEBAB5]"
          }`}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>PDF</span>
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {caps.value && !caps.value.available && (
          <div role="status" className="nl-panel border-[#F1C66D]/40 text-sm text-[#F1C66D]">
            File uploads are currently unavailable in this environment until writable private storage is configured.
          </div>
        )}

        {/* File picker + desktop drag & drop */}
        {file ? (
          <div className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[#F1C66D] bg-[#141414] px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-5 w-5 shrink-0 text-[#F1C66D]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#F8F4EA]">{file.name}</p>
                <p className="text-xs text-[#BEBAB5]">
                  {formatBytes(file.size)} · {file.type || resourceType.toUpperCase()}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              aria-label="Remove selected file"
              onClick={() => {
                setFile(null);
                setPendingSubmissionId(null);
              }}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#BEBAB5] hover:bg-[#1c1c1c]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              selectFile(e.dataTransfer.files?.[0] ?? null);
            }}
            className={`flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-center text-sm font-semibold transition-colors ${
              dragging
                ? "border-[#C81028] bg-[#1c1c1c] text-[#F1C66D]"
                : "border-[#F1C66D] bg-[#141414] text-[#F8F4EA] hover:bg-[#1c1c1c]"
            }`}
          >
            <Upload className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
            <span>{resourceType === "video" ? "Choose or drop video" : "Choose or drop PDF"}</span>
            <input
              type="file"
              accept={resourceType === "video" ? "video/mp4,video/webm,video/quicktime" : "application/pdf"}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        )}
        <p className="text-xs text-[#BEBAB5]">
          {resourceType === "video"
            ? "Supported: MP4, WebM, MOV up to 500 MB. Submissions stay private until reviewed and published."
            : "Supported: PDF up to 50 MB. Submissions stay private until reviewed and published."}
        </p>

        <label className="nl-label">
          Title
          <input
            type="text"
            required
            minLength={2}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Resource title"
            className="nl-input"
          />
        </label>

        <label className="nl-label">
          Level
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value as typeof level)}
            className="nl-input"
          >
            <option value="N1">N1</option>
            <option value="N2">N2</option>
            <option value="N3">N3</option>
            <option value="N4">N4</option>
            <option value="N5">N5</option>
            <option value="other">Other Resources</option>
          </select>
        </label>

        {resourceType === "video" ? (
          <>
            <label className="nl-label">
              Collection
              <input
                type="text"
                maxLength={120}
                value={collectionName}
                onChange={(e) => setCollectionName(e.target.value)}
                placeholder="e.g. Nihongo Mori"
                className="nl-input"
              />
            </label>
            <label className="nl-label">
              Subject
              <select
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                className="nl-input"
              >
                <option value="Grammar">Grammar</option>
                <option value="Kanji">Kanji</option>
                <option value="Vocabulary">Vocabulary</option>
                <option value="Listening">Listening</option>
                <option value="Reading">Reading</option>
                <option value="Other">Other</option>
              </select>
            </label>
          </>
        ) : (
          <label className="nl-label">
            Description
            <textarea
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of this PDF"
              className="nl-input py-2.5"
            />
          </label>
        )}

        <label className="nl-label">
          Source / Rights details
          <input
            type="text"
            required
            minLength={2}
            maxLength={500}
            value={sourceRights}
            onChange={(e) => setSourceRights(e.target.value)}
            placeholder="Original creator, license, or permission note"
            className="nl-input"
          />
        </label>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[#F8F4EA]">
          <button
            type="button"
            role="checkbox"
            aria-checked={permissionConfirmed}
            onClick={() => setPermissionConfirmed((v) => !v)}
            className={`grid h-6 w-6 shrink-0 place-items-center rounded border-2 ${
              permissionConfirmed
                ? "border-[#C81028] bg-[#C81028] text-white"
                : "border-[#F8F4EA]/45 text-transparent"
            }`}
          >
            <Check className="h-4 w-4" aria-hidden="true" />
          </button>
          <span>I have permission to share this file.</span>
        </label>

        {uploadProgress !== null && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#BEBAB5]">
              <span>Uploading file…</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#141414]">
              <div
                className="h-full rounded-full bg-[#C81028] transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-[#FF4D63]">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy || (caps.value ? !caps.value.available : false)}
            className="nl-btn-primary flex-1"
          >
            {busy ? "Uploading…" : pendingSubmissionId ? "Retry upload" : "Submit for review"}
          </button>
          {busy && (
            <button type="button" onClick={handleCancelUpload} className="nl-btn-outline">
              Cancel
            </button>
          )}
        </div>
      </form>
    </PageFrame>
  );
}

export function SubmitResourcePage() {
  return (
    <RequireAccount>
      <SubmitResourceInner />
    </RequireAccount>
  );
}

function SubmissionBadge({ status }: { status: ResourceSubmission["status"] }) {
  const styles: Record<ResourceSubmission["status"], string> = {
    pending_review: "bg-[#F1C66D] text-[#080808]",
    approved: "bg-emerald-700 text-white",
    rejected: "bg-[#C81028] text-white",
    published: "bg-sky-700 text-white",
  };
  const labels: Record<ResourceSubmission["status"], string> = {
    pending_review: "Pending review",
    approved: "Approved",
    rejected: "Rejected",
    published: "Published",
  };
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

function MySubmissionsInner() {
  const [page, setPage] = useState(1);
  const load = useCallback((signal: AbortSignal) => learner.mySubmissions(page, 20, signal), [page]);
  const { value, error } = useLoad(load);

  return (
    <PageFrame
      title="My submissions"
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo="/profile"
    >
      <div className="flex flex-col items-center gap-1 text-center">
        <GraduationCap className="h-6 w-6 text-[#F1C66D]" aria-hidden="true" />
        <p className="text-sm text-[#BEBAB5]">Track your videos and PDFs.</p>
      </div>

      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading submissions…</Loading>
      ) : value.items.length === 0 ? (
        <div className="nl-panel text-center text-sm text-[#BEBAB5]">
          You have not submitted any resources yet.
        </div>
      ) : (
        <>
          <ul className="divide-y divide-[#F8F4EA]/10">
            {value.items.map((sub) => (
              <li key={sub.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#141414] text-[#F8F4EA]">
                    {sub.resourceType === "video" ? (
                      <Play className="h-5 w-5 fill-current text-[#C81028]" aria-hidden="true" />
                    ) : (
                      <FileText className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display truncate text-base font-bold text-[#F8F4EA]">
                      {sub.title}
                    </p>
                    <p className="text-sm text-[#BEBAB5]">
                      {sub.resourceType === "video" ? "Video" : "PDF"} · {levelLabel(sub.jlptLevel)}
                      {sub.uploadStatus !== "uploaded" && (
                        <span className="ml-2 text-xs text-[#F1C66D]">
                          ({sub.uploadStatus === "pending_upload" ? "Upload pending" : "Upload failed"})
                        </span>
                      )}
                    </p>
                    {sub.reviewNote && (
                      <p className="mt-0.5 text-xs italic text-[#BEBAB5]">{sub.reviewNote}</p>
                    )}
                  </div>
                </div>
                <SubmissionBadge status={sub.status} />
              </li>
            ))}
          </ul>
          <Pagination result={value} change={setPage} />
        </>
      )}

      <Link to="/profile/submit" className="nl-btn-outline w-full">
        <Upload className="h-4 w-4" aria-hidden="true" />
        <span>Submit a resource</span>
      </Link>
    </PageFrame>
  );
}

export function MySubmissionsPage() {
  return (
    <RequireAccount>
      <MySubmissionsInner />
    </RequireAccount>
  );
}
