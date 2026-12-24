import { useCallback, useState, type FormEvent } from "react";
import { learner, type ResourceComment } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";
import { Loading, Pagination, Problem } from "./PageFrame";

function formatRelative(iso: string): string {
  const diffMs = Date.now() - Date.parse(iso);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString();
}

export default function DiscussionSection({ resourceCode }: { resourceCode: string }) {
  const { user } = useSession();
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ResourceComment | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const isApproved = user?.status === "approved" || user?.status === "administrator";
  const isAdmin = user?.role === "admin" && user?.status === "administrator";

  const loadComments = useCallback(
    (signal: AbortSignal) => {
      if (!isApproved) return Promise.resolve(null);
      return learner.comments(resourceCode, page, 20, signal);
    },
    [resourceCode, page, isApproved],
  );
  const { value, error, reload } = useLoad(loadComments);

  async function handlePost(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    setBusy(true);
    setSubmitError("");
    try {
      await learner.postComment(resourceCode, draft.trim(), null);
      setDraft("");
      reload();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not post comment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReply(e: FormEvent) {
    e.preventDefault();
    if (!replyTo || !replyDraft.trim() || busy) return;
    setBusy(true);
    setSubmitError("");
    try {
      await learner.postComment(resourceCode, replyDraft.trim(), replyTo.id);
      setReplyDraft("");
      setReplyTo(null);
      reload();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not post reply.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEdit(id: string) {
    if (!editDraft.trim() || busy) return;
    setBusy(true);
    setSubmitError("");
    try {
      await learner.editComment(id, editDraft.trim());
      setEditingId(null);
      setEditDraft("");
      reload();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not update comment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (busy) return;
    setBusy(true);
    setSubmitError("");
    try {
      await learner.deleteComment(id);
      reload();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not delete comment.");
    } finally {
      setBusy(false);
    }
  }

  if (!isApproved) {
    return (
      <section aria-labelledby="comments-heading" className="pt-2">
        <h2 id="comments-heading" className="font-display text-xl font-bold text-[#F8F4EA]">
          Comments
        </h2>
        <p className="mt-2 text-sm text-[#BEBAB5]">
          Sign in with an approved account to view and join the discussion.
        </p>
      </section>
    );
  }

  const userInitial = user?.fullName?.slice(0, 1).toUpperCase() || "L";

  return (
    <section aria-labelledby="comments-heading" className="space-y-4 border-t border-[#F8F4EA]/10 pt-4">
      <h2 id="comments-heading" className="font-display text-2xl font-bold text-[#F8F4EA]">
        Comments
      </h2>

      {/* New comment composer */}
      <form onSubmit={(e) => void handlePost(e)} className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#F1C66D]/60 bg-[#141414] text-sm font-bold text-[#F1C66D]"
        >
          {userInitial}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a comment…"
            aria-label="Add a comment"
            maxLength={2000}
            className="nl-input w-full"
          />
          {draft.trim() && (
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="nl-button"
                onClick={() => setDraft("")}
                disabled={busy}
              >
                Cancel
              </button>
              <button type="submit" className="nl-btn-primary" disabled={busy}>
                {busy ? "Posting…" : "Post comment"}
              </button>
            </div>
          )}
        </div>
      </form>

      {submitError && (
        <p role="alert" className="text-sm text-[#FF4D63]">
          {submitError}
        </p>
      )}

      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading comments…</Loading>
      ) : value.items.length === 0 ? (
        <p className="py-2 text-sm text-[#BEBAB5]">
          No comments yet. Ask a question or share a helpful tip!
        </p>
      ) : (
        <ul className="space-y-4">
          {value.items.map((comment) => {
            const isOwn = comment.userId === user?.id;
            return (
              <li key={comment.id} className="space-y-3 border-b border-[#F8F4EA]/10 pb-3">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#C81028] text-sm font-bold text-white"
                  >
                    {comment.authorName.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold text-[#F8F4EA]">
                        {comment.authorName}
                      </span>
                      <span className="text-[#BEBAB5]">
                        · {formatRelative(comment.createdAt)}
                      </span>
                    </div>

                    {editingId === comment.id ? (
                      <div className="space-y-2 pt-1">
                        <textarea
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          rows={2}
                          maxLength={2000}
                          className="nl-input w-full py-2"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="nl-btn-primary"
                            disabled={busy}
                            onClick={() => void handleEdit(comment.id)}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="nl-button"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="break-words text-sm text-[#F8F4EA]">{comment.body}</p>
                    )}

                    <div className="flex flex-wrap gap-3 pt-1 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTo(comment);
                          setReplyDraft("");
                        }}
                        className="text-[#F1C66D] hover:underline"
                      >
                        Reply
                      </button>
                      {isOwn && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(comment.id);
                            setEditDraft(comment.body);
                          }}
                          className="text-[#BEBAB5] hover:text-[#F8F4EA]"
                        >
                          Edit
                        </button>
                      )}
                      {(isOwn || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(comment.id)}
                          className="text-[#FF4D63] hover:underline"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Threaded replies */}
                {(comment.replies?.length ?? 0) > 0 && (
                  <ul className="ml-6 space-y-3 border-l border-[#F8F4EA]/15 pl-4">
                    {comment.replies!.map((reply) => {
                      const ownReply = reply.userId === user?.id;
                      return (
                        <li key={reply.id} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F1C66D]/25 text-xs font-bold text-[#F1C66D]"
                          >
                            {reply.authorName.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-[#F8F4EA]">
                                {reply.authorName}
                              </span>
                              <span className="text-[#BEBAB5]">
                                · {formatRelative(reply.createdAt)}
                              </span>
                            </div>
                            <p className="break-words text-sm text-[#F8F4EA]">{reply.body}</p>
                            {(ownReply || isAdmin) && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(reply.id)}
                                className="text-xs text-[#FF4D63] hover:underline"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {value && <Pagination result={value} change={setPage} />}

      {/* Reply composer */}
      {replyTo && (
        <form
          onSubmit={(e) => void handleReply(e)}
          className="nl-panel space-y-3 border-[#F1C66D]/30"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#F8F4EA]">
              Reply to {replyTo.authorName}
            </h3>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-sm text-[#BEBAB5] hover:text-[#F8F4EA]"
            >
              Cancel
            </button>
          </div>
          <textarea
            value={replyDraft}
            onChange={(e) => setReplyDraft(e.target.value)}
            rows={3}
            maxLength={2000}
            required
            placeholder="Write your reply…"
            aria-label={`Reply to ${replyTo.authorName}`}
            className="nl-input w-full py-2"
          />
          <button type="submit" disabled={busy} className="nl-btn-primary w-full">
            {busy ? "Posting…" : "Post reply"}
          </button>
        </form>
      )}
    </section>
  );
}
