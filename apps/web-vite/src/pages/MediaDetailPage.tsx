import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Bookmark, Bug, Check, ChevronRight } from "lucide-react";
import { useParams } from "react-router-dom";
import DiscussionSection from "@/components/DiscussionSection";
import { AccessMedia, DownloadButton } from "@/components/MediaAccess";
import { Loading, PageFrame, Problem } from "@/components/PageFrame";
import TechnicalReportSheet from "@/components/TechnicalReportSheet";
import VideoPlayer from "@/components/video/VideoJsPlayer";
import { fetchResource, learner, resourceTitle } from "@/lib/api";
import { levelLabel } from "@/lib/levels";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";

const PdfViewer = lazy(() => import("@/components/PdfViewer"));

export default function MediaDetailPage({ kind }: { kind: "video" | "pdf" }) {
  const { code = "" } = useParams();
  const { user } = useSession();
  const isApproved = user?.status === "approved" || user?.status === "administrator";
  const sessionKey = `${user?.id ?? ""}:${user?.status ?? ""}`;

  const loadResource = useCallback(
    (signal: AbortSignal) => {
      void sessionKey;
      return fetchResource(code, signal);
    },
    [code, sessionKey],
  );
  const { value: resource, error } = useLoad(loadResource);

  const loadState = useCallback(
    (signal: AbortSignal) => {
      if (!isApproved || !code) return Promise.resolve(null);
      return learner.getState(code, signal);
    },
    [isApproved, code],
  );
  const { value: stateRes } = useLoad(loadState);

  const [isCompleted, setIsCompleted] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [resumePosition, setResumePosition] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [reportOpen, setReportOpen] = useState(false);
  const [stateError, setStateError] = useState("");
  const touchedOpened = useRef(false);

  useEffect(() => {
    touchedOpened.current = false;
  }, [code]);

  useEffect(() => {
    const st = stateRes?.state;
    if (!st) return;
    setIsCompleted(st.isCompleted);
    setIsBookmarked(st.isBookmarked);
    setResumePosition(st.resumePositionSeconds);
    setCurrentPage(st.resumePage || 1);
  }, [stateRes]);

  useEffect(() => {
    if (!isApproved || !resource || touchedOpened.current) return;
    touchedOpened.current = true;
    void learner.saveState(code, { touchOpened: true }).catch(() => {});
  }, [isApproved, resource, code]);

  async function toggleCompleted() {
    if (!isApproved) return;
    const next = !isCompleted;
    setIsCompleted(next);
    setStateError("");
    try {
      await learner.saveState(code, { isCompleted: next, clientUpdatedAt: new Date().toISOString() });
    } catch (err) {
      setIsCompleted(!next);
      setStateError(err instanceof Error ? err.message : "Could not save completion state.");
    }
  }

  async function toggleBookmark() {
    if (!isApproved) return;
    const next = !isBookmarked;
    setIsBookmarked(next);
    setStateError("");
    try {
      await learner.saveState(code, { isBookmarked: next, clientUpdatedAt: new Date().toISOString() });
    } catch (err) {
      setIsBookmarked(!next);
      setStateError(err instanceof Error ? err.message : "Could not save bookmark.");
    }
  }

  const handleVideoProgress = useCallback(
    (seconds: number) => {
      if (!isApproved) return;
      setResumePosition(seconds);
      void learner
        .saveState(code, {
          resumePositionSeconds: seconds,
          touchOpened: true,
          clientUpdatedAt: new Date().toISOString(),
        })
        .catch(() => {});
    },
    [isApproved, code],
  );

  const handlePageChange = useCallback(
    (page: number) => {
      setCurrentPage(page);
      if (!isApproved) return;
      void learner
        .saveState(code, {
          resumePage: page,
          touchOpened: true,
          clientUpdatedAt: new Date().toISOString(),
        })
        .catch(() => {});
    },
    [isApproved, code],
  );

  const title = resource ? resourceTitle(resource) : kind === "pdf" ? "PDF Reader" : "Video Player";
  const breadcrumb = resource
    ? [
        levelLabel(resource.jlpt_level),
        resource.course?.title,
        resource.subcategory || resource.category,
      ]
        .filter(Boolean)
        .join(" / ")
    : "";

  return (
    <PageFrame title={title} hideTitle>
      {error ? (
        <Problem error={error} />
      ) : !resource ? (
        <Loading>Loading {kind}…</Loading>
      ) : resource.resource_type !== kind ? (
        <p role="alert" className="nl-panel text-sm text-[#FF4D63]">
          This resource is a {resource.resource_type}, not a {kind}.
        </p>
      ) : (
        <div className="space-y-4">
          {kind === "pdf" && (
            <div className="space-y-1.5 pt-2">
              <span className="inline-block rounded-full border border-[#F1C66D]/50 bg-[#141414] px-3 py-0.5 text-xs font-semibold text-[#F1C66D]">
                {levelLabel(resource.jlpt_level)} PDF
              </span>
              <h1 className="font-display text-2xl font-bold text-[#F8F4EA] sm:text-3xl">
                {title}
              </h1>
            </div>
          )}

          {/* Media Player / PDF Reader */}
          <div className={kind === "video" ? "lg:grid lg:grid-cols-3 lg:gap-6" : ""}>
            <div className={kind === "video" ? "lg:col-span-2" : ""}>
              <AccessMedia code={code} operation={kind === "pdf" ? "read" : "watch"}>
                {(url) => (
                  <div className="space-y-3">
                    <DownloadButton
                      code={code}
                      type={resource.resource_type}
                      available={resource.download_available}
                    />
                    {kind === "pdf" ? (
                      <Suspense fallback={<Loading>Loading PDF reader…</Loading>}>
                        <PdfViewer
                          key={url}
                          source={url}
                          initialPage={currentPage}
                          onPageChange={handlePageChange}
                        />
                      </Suspense>
                    ) : (
                      <VideoPlayer
                        src={url}
                        title={title}
                        initialTime={resumePosition}
                        onProgress={handleVideoProgress}
                      />
                    )}
                  </div>
                )}
              </AccessMedia>
            </div>

            <div className={kind === "video" ? "mt-4 space-y-4 lg:mt-0" : "mt-4 space-y-4"}>
              {kind === "video" && (
                <div>
                  {breadcrumb && (
                    <p className="text-sm font-medium text-[#F1C66D]">{breadcrumb}</p>
                  )}
                  <h1 className="font-display mt-1 text-2xl font-bold text-[#F8F4EA] sm:text-3xl">
                    {title}
                  </h1>
                </div>
              )}

              {/* Independent completion, bookmark, and technical report controls */}
              <div className="divide-y divide-[#F8F4EA]/10 border-y border-[#F8F4EA]/10">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isCompleted}
                  disabled={!isApproved}
                  onClick={() => void toggleCompleted()}
                  className="flex min-h-12 w-full items-center justify-between gap-3 py-2.5 text-left disabled:opacity-50"
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`grid h-6 w-6 place-items-center rounded border-2 ${
                        isCompleted
                          ? "border-[#C81028] bg-[#C81028] text-white"
                          : "border-[#F8F4EA]/45 text-transparent"
                      }`}
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-medium text-[#F8F4EA]">
                      {kind === "pdf" ? "Mark as read" : "Mark as watched"}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#BEBAB5]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-pressed={isBookmarked}
                  disabled={!isApproved}
                  onClick={() => void toggleBookmark()}
                  className="flex min-h-12 w-full items-center justify-between gap-3 py-2.5 text-left disabled:opacity-50"
                >
                  <span className="flex items-center gap-3">
                    <Bookmark
                      className={`h-5 w-5 text-[#F1C66D] ${isBookmarked ? "fill-[#F1C66D]" : ""}`}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-[#F8F4EA]">
                      {isBookmarked ? "Bookmarked" : "Bookmark"}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#BEBAB5]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  disabled={!isApproved}
                  onClick={() => setReportOpen(true)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 py-2.5 text-left disabled:opacity-50"
                >
                  <span className="flex items-center gap-3">
                    <Bug className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />
                    <span className="text-sm font-medium text-[#F8F4EA] underline decoration-[#F8F4EA]/30 underline-offset-4">
                      Report a problem
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#BEBAB5]" aria-hidden="true" />
                </button>
              </div>

              {stateError && (
                <p role="alert" className="text-sm text-[#FF4D63]">
                  {stateError}
                </p>
              )}
            </div>
          </div>

          <DiscussionSection resourceCode={code} />

          <TechnicalReportSheet
            open={reportOpen}
            onClose={() => setReportOpen(false)}
            resourceCode={code}
            resourceTitle={title}
            resourceType={kind}
            playbackTimeSeconds={resumePosition}
            pdfPage={currentPage}
          />
        </div>
      )}
    </PageFrame>
  );
}
