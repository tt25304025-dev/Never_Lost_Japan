import { useCallback, useMemo, useState } from "react";
import { BookOpen, Check, ChevronRight, FileText, Headphones, Layers, Play, Search } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Loading, PageFrame, Problem } from "@/components/PageFrame";
import { learner, resourceTitle, searchResources, type ResourceSummary } from "@/lib/api";
import {
  collectionImage,
  LEVEL_TILES,
  levelLabel,
  normalizeLevelParam,
  resourceThumbnail,
  subjectJapaneseLabel,
} from "@/lib/levels";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";

function SubjectIcon({ title }: { title: string }) {
  const lower = title.toLowerCase();
  if (lower.includes("kanji")) return <span className="text-lg font-bold text-[#F1C66D]">漢</span>;
  if (lower.includes("listen")) return <Headphones className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />;
  if (lower.includes("vocab")) return <Layers className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />;
  if (lower.includes("read")) return <FileText className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />;
  return <BookOpen className="h-5 w-5 text-[#F1C66D]" aria-hidden="true" />;
}

export default function VideosPage() {
  const [params, setParams] = useSearchParams();
  const level = normalizeLevelParam(params.get("level"));
  const collectionSlug = params.get("collection");
  const subjectId = params.get("subject");
  const [collectionQuery, setCollectionQuery] = useState("");
  const { user } = useSession();
  const sessionKey = `${user?.id ?? "guest"}:${user?.status ?? "guest"}`;

  const loadVideos = useCallback(
    async (signal: AbortSignal) => {
      void sessionKey;
      if (!level) return null;
      const first = await searchResources({ type: "video", level, page: 1, pageSize: 100 }, signal);
      if (first.totalPages <= 1) return first;
      const all = [...first.items];
      for (let page = 2; page <= first.totalPages; page++) {
        if (signal.aborted) break;
        const next = await searchResources({ type: "video", level, page, pageSize: 100 }, signal);
        all.push(...next.items);
      }
      return { ...first, items: all };
    },
    [level, sessionKey],
  );
  const { value: videosResult, error: videosError } = useLoad(loadVideos);

  const loadProgress = useCallback(
    (signal: AbortSignal) => {
      void sessionKey;
      if (!user || (user.status !== "approved" && user.status !== "administrator")) {
        return Promise.resolve(null);
      }
      return learner.progress(signal);
    },
    [user, sessionKey],
  );
  const { value: progressData, reload: reloadProgress } = useLoad(loadProgress);

  const [optimisticCompleted, setOptimisticCompleted] = useState<Record<string, boolean>>({});
  const [toggleError, setToggleError] = useState<string>("");

  const completedMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const st of progressData?.states ?? []) {
      map[st.resourceCode] = st.isCompleted;
    }
    return { ...map, ...optimisticCompleted };
  }, [progressData, optimisticCompleted]);

  async function toggleLessonComplete(code: string) {
    if (!user || (user.status !== "approved" && user.status !== "administrator")) {
      setToggleError("Sign in with an approved account to track lesson completion.");
      return;
    }
    setToggleError("");
    const nextVal = !completedMap[code];
    setOptimisticCompleted((prev) => ({ ...prev, [code]: nextVal }));
    try {
      await learner.saveState(code, { isCompleted: nextVal });
      reloadProgress();
    } catch (err) {
      setOptimisticCompleted((prev) => ({ ...prev, [code]: !nextVal }));
      setToggleError(err instanceof Error ? err.message : "Could not save completion state.");
    }
  }

  // 1. Level selector (02-Video-Library)
  if (!level) {
    return (
      <PageFrame
        title="Video Library"
        subtitle="動画"
        bannerImage="/images/japanese/nihongo-mori/hero.png"
      >
        <section aria-labelledby="choose-video-level">
          <h2 id="choose-video-level" className="mb-3 text-base font-semibold text-[#F8F4EA]">
            Choose your level
          </h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {LEVEL_TILES.map((tile) => (
              <Link
                key={tile.key}
                to={`/videos?level=${tile.key}`}
                className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#F8F4EA]/12 bg-[#141414]"
              >
                <img
                  src={tile.image}
                  alt=""
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(8,8,8,0.08) 0%, rgba(8,8,8,0.82) 100%)",
                  }}
                />
                <div className="absolute inset-x-3 bottom-3">
                  <p className="font-display text-2xl leading-none font-bold text-[#F8F4EA]">
                    {tile.title}
                  </p>
                  <p className="mt-1 text-xs font-medium text-[#F8F4EA]/90">
                    {tile.subtitle}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </PageFrame>
    );
  }

  const items = videosResult?.items ?? [];

  // Group into collections
  const collectionsMap = new Map<string, { slug: string; title: string; items: ResourceSummary[] }>();
  for (const item of items) {
    const slug = item.course?.slug || "general";
    const title = item.course?.title || (slug === "general" ? "All Videos" : slug);
    const existing = collectionsMap.get(slug) ?? { slug, title, items: [] };
    existing.items.push(item);
    collectionsMap.set(slug, existing);
  }
  const allCollections = [...collectionsMap.values()];

  // 2. Collections view (04-Video-Collections)
  if (!collectionSlug) {
    const filteredCollections = collectionQuery.trim()
      ? allCollections.filter((c) =>
          c.title.toLowerCase().includes(collectionQuery.trim().toLowerCase()),
        )
      : allCollections;

    return (
      <PageFrame
        title={`${levelLabel(level)} Collections`}
        subtitle={`Videos / ${levelLabel(level)}`}
        bannerImage="/images/japanese/nihongo-mori/hero.png"
        backTo="/videos"
      >
        {videosError ? (
          <Problem error={videosError} />
        ) : !videosResult ? (
          <Loading>Loading video collections…</Loading>
        ) : allCollections.length === 0 ? (
          <div className="nl-panel space-y-3 text-center">
            <p className="text-[#BEBAB5]">No videos available for this level yet.</p>
            <Link to="/videos" className="nl-btn-outline">
              Change level
            </Link>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 rounded-full border border-[#F8F4EA]/18 bg-[#141414] px-3.5 py-1.5">
              <Search className="h-5 w-5 shrink-0 text-[#C81028]" aria-hidden="true" />
              <input
                type="search"
                value={collectionQuery}
                onChange={(e) => setCollectionQuery(e.target.value)}
                placeholder="Search collections"
                aria-label="Search collections"
                className="min-h-10 w-full bg-transparent text-sm text-[#F8F4EA] placeholder:text-[#BEBAB5] focus:outline-none"
              />
            </div>

            {filteredCollections.length === 0 ? (
              <p className="py-4 text-center text-sm text-[#BEBAB5]">
                No collections match "{collectionQuery}".
              </p>
            ) : (
              <ul className="divide-y divide-[#F8F4EA]/10">
                {filteredCollections.map((col) => (
                  <li key={col.slug}>
                    <Link
                      to={`/videos?level=${level}&collection=${encodeURIComponent(col.slug)}`}
                      className="nl-row"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={collectionImage(col.slug)}
                          alt=""
                          loading="lazy"
                          className="h-14 w-20 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0">
                          <p className="font-display truncate text-lg font-bold text-[#F8F4EA]">
                            {col.title}
                          </p>
                          <p className="text-sm text-[#BEBAB5]">
                            {level === "other" ? "Other Resources" : `JLPT ${level}`} · {col.items.length}{" "}
                            {col.items.length === 1 ? "lesson" : "lessons"}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </PageFrame>
    );
  }

  const activeCollection = collectionsMap.get(collectionSlug);

  // Group collection items by subject (category/subcategory)
  const subjectsMap = new Map<string, { id: string; title: string; items: ResourceSummary[] }>();
  for (const item of activeCollection?.items ?? []) {
    const subTitle = item.subcategory || item.category || "All Lessons";
    const subId = subTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "all";
    const existing = subjectsMap.get(subId) ?? { id: subId, title: subTitle, items: [] };
    existing.items.push(item);
    subjectsMap.set(subId, existing);
  }
  const subjects = [...subjectsMap.values()];

  // 3. Subjects view (05-Video-Subjects) — only if multiple subjects or explicit subject not chosen
  if (!subjectId && subjects.length > 1) {
    return (
      <PageFrame
        title={activeCollection?.title ?? collectionSlug}
        subtitle={`Videos / ${levelLabel(level)} / ${activeCollection?.title ?? collectionSlug}`}
        bannerImage="/images/japanese/nihongo-mori/hero.png"
        backTo={`/videos?level=${level}`}
      >
        <section aria-labelledby="choose-subject">
          <h2 id="choose-subject" className="mb-2 text-base font-semibold text-[#F8F4EA]">
            Choose a subject
          </h2>
          <ul className="divide-y divide-[#F8F4EA]/10">
            {subjects.map((sub) => {
              const jp = subjectJapaneseLabel(sub.title);
              return (
                <li key={sub.id}>
                  <Link
                    to={`/videos?level=${level}&collection=${encodeURIComponent(collectionSlug)}&subject=${encodeURIComponent(sub.id)}`}
                    className="nl-row"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#F1C66D]/45 bg-[#141414]">
                        <SubjectIcon title={sub.title} />
                      </span>
                      <div>
                        <p className="font-display text-lg font-bold text-[#F8F4EA]">
                          {sub.title}
                        </p>
                        <p className="text-sm text-[#F1C66D]">
                          {jp ? `${jp} · ` : ""}{sub.items.length} {sub.items.length === 1 ? "lesson" : "lessons"}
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
      </PageFrame>
    );
  }

  // 4. Lesson List (06-Lesson-List)
  const activeSubject = subjectId ? subjectsMap.get(subjectId) : subjects[0];
  const rawLessons = activeSubject?.items ?? activeCollection?.items ?? [];
  const lessons = [...rawLessons].sort((a, b) =>
    resourceTitle(a).localeCompare(resourceTitle(b), undefined, { numeric: true, sensitivity: "base" }),
  );
  const totalCount = lessons.length;
  const completedCount = lessons.filter((l) => completedMap[l.public_resource_code]).length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const nextIncomplete = lessons.find((l) => !completedMap[l.public_resource_code]) ?? lessons[0];

  const backPath =
    subjects.length > 1
      ? `/videos?level=${level}&collection=${encodeURIComponent(collectionSlug)}`
      : `/videos?level=${level}`;

  return (
    <PageFrame
      title={activeSubject?.title ?? activeCollection?.title ?? "Lessons"}
      subtitle={`${levelLabel(level)} / ${activeCollection?.title ?? collectionSlug}`}
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo={backPath}
    >
      {videosError ? (
        <Problem error={videosError} />
      ) : !videosResult ? (
        <Loading>Loading lessons…</Loading>
      ) : totalCount === 0 ? (
        <div className="nl-panel space-y-3 text-center">
          <p className="text-[#BEBAB5]">No lessons found in this subject.</p>
          <button
            type="button"
            className="nl-btn-outline"
            onClick={() => setParams({ level })}
          >
            Back to collections
          </button>
        </div>
      ) : (
        <>
          {/* Progress header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm text-[#BEBAB5]">
              <span>
                {completedCount} of {totalCount} completed
              </span>
              <span className="font-semibold text-[#F8F4EA]">{percent}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#141414]">
              <div
                className="h-full rounded-full bg-[#C81028] transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          {toggleError && (
            <p role="alert" className="text-sm text-[#FF4D63]">
              {toggleError}
            </p>
          )}

          {/* Lesson rows: ONLY inline completion checkbox, independent from row click */}
          <ul className="divide-y divide-[#F8F4EA]/10">
            {lessons.map((lesson, idx) => {
              const code = lesson.public_resource_code;
              const isDone = Boolean(completedMap[code]);
              const seq = String(idx + 1).padStart(2, "0");
              return (
                <li key={code} className="flex items-center gap-3 py-3">
                  <Link
                    to={`/videos/${encodeURIComponent(code)}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:bg-[#141414]/60"
                  >
                    <img
                      src={resourceThumbnail(lesson)}
                      alt=""
                      loading="lazy"
                      className="h-14 w-24 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#F8F4EA]">
                        {seq} {resourceTitle(lesson)}
                      </p>
                      <p className="text-sm text-[#BEBAB5]">
                        {levelLabel(lesson.jlpt_level)} · Video
                      </p>
                    </div>
                  </Link>

                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isDone}
                    aria-label={`Mark ${resourceTitle(lesson)} as completed`}
                    onClick={() => void toggleLessonComplete(code)}
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 transition ${
                      isDone
                        ? "border-[#C81028] bg-[#C81028] text-white"
                        : "border-[#F8F4EA]/45 bg-transparent text-transparent hover:border-[#F8F4EA]"
                    }`}
                  >
                    <Check className="h-5 w-5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>

          {nextIncomplete && (
            <Link
              to={`/videos/${encodeURIComponent(nextIncomplete.public_resource_code)}`}
              className="nl-btn-primary w-full text-base"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>
                Continue {resourceTitle(nextIncomplete)}
              </span>
            </Link>
          )}
        </>
      )}
    </PageFrame>
  );
}
