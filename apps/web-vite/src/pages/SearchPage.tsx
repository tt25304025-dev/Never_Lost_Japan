import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, FileText, Play, Search, SlidersHorizontal, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Loading, PageFrame, Pagination, Problem } from "@/components/PageFrame";
import { fetchFacets, resourceTitle, searchResources } from "@/lib/api";
import { levelLabel, resourceDetailPath, resourceThumbnail } from "@/lib/levels";
import { useLoad } from "@/lib/useLoad";

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const type = (params.get("type") as "all" | "video" | "pdf") || "all";
  const level = params.get("level") ?? "";
  const category = params.get("category") ?? "";
  const course = params.get("course") ?? "";
  const page = Math.max(1, Number(params.get("page") || "1") || 1);

  const [composing, setComposing] = useState(false);
  const [draftQ, setDraftQ] = useState(q);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = filterDialog.current;
    if (!el) return;
    if (filterOpen && !el.open) el.showModal();
    else if (!filterOpen && el.open) el.close();
  }, [filterOpen]);

  const loadFacets = useCallback(
    (signal: AbortSignal) => fetchFacets(type === "all" ? undefined : type, signal),
    [type],
  );
  const { value: facets } = useLoad(loadFacets);

  const loadResults = useCallback(
    (signal: AbortSignal) =>
      searchResources(
        {
          q: q || undefined,
          type: type === "all" ? undefined : type,
          level: level || undefined,
          category: category || undefined,
          course: course || undefined,
          page,
          pageSize: 20,
        },
        signal,
      ),
    [q, type, level, category, course, page],
  );
  const { value, error, reload } = useLoad(loadResults, 200);

  function setParam(updates: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in updates)) next.set("page", "1");
    setParams(next, { replace: true });
  }

  return (
    <PageFrame
      title="Search"
      bannerImage="/images/japanese/nihongo-mori/hero.png"
    >
      {/* Search input */}
      <div className="flex items-center gap-2 rounded-full border border-[#F8F4EA]/18 bg-[#141414] px-3.5 py-1.5">
        <Search className="h-5 w-5 shrink-0 text-[#C81028]" aria-hidden="true" />
        <input
          type="search"
          value={composing ? draftQ : q}
          onCompositionStart={() => {
            setComposing(true);
            setDraftQ(q);
          }}
          onCompositionEnd={(e) => {
            setComposing(false);
            setParam({ q: e.currentTarget.value });
          }}
          onChange={(e) => {
            setDraftQ(e.target.value);
            if (!composing) setParam({ q: e.target.value });
          }}
          placeholder="Search videos, PDFs, or codes"
          aria-label="Search videos, PDFs, or codes"
          className="min-h-10 w-full bg-transparent text-sm text-[#F8F4EA] placeholder:text-[#BEBAB5] focus:outline-none"
        />
        {(q || draftQ) && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setDraftQ("");
              setParam({ q: null });
            }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#BEBAB5] hover:bg-[#1c1c1c]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Scope segmented control: All | Videos | PDFs */}
      <div
        role="group"
        aria-label="Resource type scope"
        className="grid grid-cols-3 overflow-hidden rounded-xl border border-[#F8F4EA]/15 bg-[#141414]"
      >
        {(
          [
            ["all", "All"],
            ["video", "Videos"],
            ["pdf", "PDFs"],
          ] as const
        ).map(([val, label]) => {
          const active = type === val;
          return (
            <button
              key={val}
              type="button"
              aria-pressed={active}
              onClick={() => setParam({ type: val })}
              className={`min-h-11 text-sm font-semibold transition ${
                active
                  ? "bg-[#C81028] text-white"
                  : "text-[#BEBAB5] hover:text-[#F8F4EA]"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Level dropdown + Filters button */}
      <div className="grid grid-cols-2 gap-3">
        <select
          aria-label="Filter by level"
          value={level}
          onChange={(e) => setParam({ level: e.target.value || null })}
          className="nl-input text-sm"
        >
          <option value="">Level: All</option>
          <option value="N1">Level: N1</option>
          <option value="N2">Level: N2</option>
          <option value="N3">Level: N3</option>
          <option value="N4">Level: N4</option>
          <option value="N5">Level: N5</option>
          <option value="other">Level: Other Resources</option>
        </select>

        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className="nl-button justify-center"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>
            Filters{category || course ? " (Active)" : ""}
          </span>
        </button>
      </div>

      {/* Optional Filters Modal */}
      <dialog
        ref={filterDialog}
        aria-labelledby="search-filters-heading"
        onCancel={() => setFilterOpen(false)}
        className="nl-panel fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md space-y-4 backdrop:bg-black/80"
      >
        <div className="flex items-center justify-between">
          <h2 id="search-filters-heading" className="font-display text-xl font-bold text-[#F8F4EA]">
            Filters
          </h2>
          <button
            type="button"
            aria-label="Close filters"
            onClick={() => setFilterOpen(false)}
            className="grid h-11 w-11 place-items-center rounded-xl text-[#BEBAB5] hover:bg-[#1c1c1c]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <label className="nl-label">
          Category
          <select
            value={category}
            onChange={(e) => setParam({ category: e.target.value || null })}
            className="nl-input"
          >
            <option value="">All categories</option>
            {[...new Set((facets?.categories ?? []).map((c) => c.category))].map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </label>

        <label className="nl-label">
          Collection
          <select
            value={course}
            onChange={(e) => setParam({ course: e.target.value || null })}
            className="nl-input"
          >
            <option value="">All collections</option>
            {(facets?.courses ?? []).map((c) => (
              <option key={`${c.level ?? ""}:${c.slug}`} value={c.slug}>
                {c.title || c.slug}
              </option>
            ))}
          </select>
        </label>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            className="nl-btn-outline flex-1"
            onClick={() => {
              setParam({ category: null, course: null, level: null });
              setFilterOpen(false);
            }}
          >
            Reset
          </button>
          <button
            type="button"
            className="nl-btn-primary flex-1"
            onClick={() => setFilterOpen(false)}
          >
            Done
          </button>
        </div>
      </dialog>

      {/* Results */}
      {error ? (
        <div className="space-y-3">
          <Problem error={error} />
          <button type="button" className="nl-btn-outline" onClick={reload}>
            Retry search
          </button>
        </div>
      ) : !value ? (
        <Loading>Searching resources…</Loading>
      ) : value.items.length === 0 ? (
        <div className="nl-panel space-y-3 text-center">
          <p className="text-[#BEBAB5]">No matching resources found.</p>
          <button
            type="button"
            className="nl-btn-outline"
            onClick={() => {
              setDraftQ("");
              setParam({ q: null, type: "all", level: null, category: null, course: null });
            }}
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-[#F8F4EA]/10">
            {value.items.map((item) => {
              const isPdf = item.resource_type === "pdf";
              return (
                <li key={item.public_resource_code}>
                  <Link to={resourceDetailPath(item)} className="nl-row">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-[#141414]">
                        <img
                          src={resourceThumbnail(item)}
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
                          {resourceTitle(item)}
                        </p>
                        <p className="truncate text-sm text-[#BEBAB5]">
                          {isPdf ? "PDF" : "Video"} · {levelLabel(item.jlpt_level)}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <Pagination result={value} change={(p) => setParam({ page: String(p) })} />
        </>
      )}
    </PageFrame>
  );
}
