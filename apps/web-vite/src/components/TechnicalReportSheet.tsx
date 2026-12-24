import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bug, X } from "lucide-react";
import { learner, type BugIssueType } from "@/lib/api";

const VIDEO_ISSUES: Array<[BugIssueType, string]> = [
  ["video_wont_play", "Video won't play"],
  ["audio_missing", "Audio missing"],
  ["buffering", "Buffering or freezing"],
  ["wrong_or_missing_file", "Wrong or missing file"],
  ["other", "Other technical issue"],
];

const PDF_ISSUES: Array<[BugIssueType, string]> = [
  ["pdf_wont_open", "PDF won't open"],
  ["unreadable_page", "Unreadable or blank page"],
  ["wrong_or_missing_file", "Wrong or missing file"],
  ["other", "Other technical issue"],
];

export default function TechnicalReportSheet({
  open,
  onClose,
  resourceCode,
  resourceTitle,
  resourceType,
  playbackTimeSeconds,
  pdfPage,
}: {
  open: boolean;
  onClose: () => void;
  resourceCode: string;
  resourceTitle: string;
  resourceType: "video" | "pdf";
  playbackTimeSeconds?: number;
  pdfPage?: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const issues = resourceType === "video" ? VIDEO_ISSUES : PDF_ISSUES;
  const [issueType, setIssueType] = useState<BugIssueType>(issues[0][0]);
  const [details, setDetails] = useState("");
  const [includeContext, setIncludeContext] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      setSent(false);
      setError("");
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await learner.reportBug(resourceCode, {
        issueType,
        details: details.trim(),
        playbackTimeSeconds:
          resourceType === "video" && includeContext && playbackTimeSeconds !== undefined
            ? Math.floor(playbackTimeSeconds)
            : null,
        pdfPage:
          resourceType === "pdf" && includeContext && pdfPage !== undefined
            ? pdfPage
            : null,
      });
      setSent(true);
      setDetails("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send technical report.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="report-problem-title"
      onCancel={onClose}
      className="nl-panel fixed inset-0 m-auto w-[calc(100%-1.5rem)] max-w-md space-y-4 border-[#F8F4EA]/20 backdrop:bg-black/80"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Bug className="h-6 w-6 shrink-0 text-[#F1C66D]" aria-hidden="true" />
          <div>
            <h2 id="report-problem-title" className="font-display text-xl font-bold text-[#F8F4EA]">
              Report a problem
            </h2>
            <p className="text-sm text-[#BEBAB5]">{resourceTitle}</p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Close report dialog"
          onClick={onClose}
          className="grid h-11 w-11 place-items-center rounded-xl text-[#BEBAB5] hover:bg-[#1c1c1c]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {sent ? (
        <div className="space-y-4 py-2">
          <p role="status" className="text-sm text-[#F8F4EA]">
            Thank you. Your technical report has been sent to the support team.
          </p>
          <button type="button" onClick={onClose} className="nl-btn-primary w-full">
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <label className="nl-label">
            <span>
              Issue <span className="text-[#C81028]">*</span>
            </span>
            <select
              value={issueType}
              onChange={(e) => setIssueType(e.target.value as BugIssueType)}
              className="nl-input"
            >
              {issues.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="nl-label">
            <span>
              Details <span className="text-[#C81028]">*</span>
            </span>
            <textarea
              required
              minLength={3}
              maxLength={2000}
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe what happened…"
              className="nl-input w-full py-2.5"
            />
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-[#F8F4EA]">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="h-5 w-5 accent-[#C81028]"
            />
            <span>
              {resourceType === "video"
                ? "Include playback time"
                : `Include current page${pdfPage ? ` (Page ${pdfPage})` : ""}`}
            </span>
          </label>

          {error && (
            <p role="alert" className="text-sm text-[#FF4D63]">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="nl-btn-primary w-full">
            {busy ? "Sending…" : "Send report"}
          </button>
        </form>
      )}
    </dialog>
  );
}
