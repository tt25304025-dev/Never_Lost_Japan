import { useCallback, useState } from "react";
import { ChevronRight, FileText, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Loading, PageFrame, Pagination, Problem } from "@/components/PageFrame";
import { resourceTitle, searchResources } from "@/lib/api";
import { LEVEL_TILES, levelLabel, normalizeLevelParam, resourceThumbnail } from "@/lib/levels";
import { useLoad } from "@/lib/useLoad";

export default function PdfsPage() {
  const [params, setParams] = useSearchParams();
  const level = normalizeLevelParam(params.get("level"));
  const qParam = params.get("q") ?? "";
  const pageParam = Math.max(1, Number(params.get("page") || "1") || 1);
  const [composing, setComposing] = useState(false);
  const [draftQuery, setDraftQuery] = useState(qParam);

  const loadPdfs = useCallback(
    (signal: AbortSignal) => {
      if (!level) return Promise.resolve(null);
      return searchResources(
        {
          type: "pdf",
          level,
          q: qParam || undefined,
          page: pageParam,
          pageSize: 20,
        },
        signal,
      );
    },
    [level, qParam, pageParam],
  );

  const { value, error } = useLoad(loadPdfs, 200);

  function updateQuery(nextQ: string) {
    const next = new URLSearchParams(params);
    if (nextQ) next.set("q", nextQ);
    else next.delete("q");
    next.set("page", "1");
    setParams(next, { replace: true });
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(nextPage));
    setParams(next);
  }

  // 1. Level selector (03-PDF-Library)
  if (!level) {
    return (
      <PageFrame
        title="PDF Library"
        subtitle="教材"
        bannerImage="/images/japanese/nihongo-mori/hero.png"
      >
        <section aria-labelledby="choose-pdf-level">
          <h2 id="choose-pdf-level" className="mb-3 text-base font-semibold text-[#F8F4EA]">
            Choose your level
          </h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {LEVEL_TILES.map((tile) => (
              <Link
                key={tile.key}
                to={`/pdf?level=${tile.key}`}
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

  // 2. Scoped PDF List (10-PDF-List) — straight to all permitted PDFs in that level
  const levelTitle = level === "other" ? "Other PDFs" : `${level} PDFs`;
  const searchPlaceholder =
    level === "other" ? "Search Other PDFs" : `Search ${level} PDFs`;

  return (
    <PageFrame
      title={levelTitle}
      subtitle={`PDF Library / ${levelLabel(level)}`}
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      backTo="/pdf"
    >
      <div className="flex items-center gap-2 rounded-full border border-[#F8F4EA]/18 bg-[#141414] px-3.5 py-1.5">
        <Search className="h-5 w-5 shrink-0 text-[#C81028]" aria-hidden="true" />
        <input
          type="search"
          value={composing ? draftQuery : qParam}
          onCompositionStart={() => {
            setComposing(true);
            setDraftQuery(qParam);
          }}
          onCompositionEnd={(e) => {
            setComposing(false);
            updateQuery(e.currentTarget.value);
          }}
          onChange={(e) => {
            setDraftQuery(e.target.value);
            if (!composing) updateQuery(e.target.value);
          }}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="min-h-10 w-full bg-transparent text-sm text-[#F8F4EA] placeholder:text-[#BEBAB5] focus:outline-none"
        />
        {(qParam || draftQuery) && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setDraftQuery("");
              updateQuery("");
            }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#BEBAB5] hover:bg-[#1c1c1c]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {error ? (
        <Problem error={error} />
      ) : !value ? (
        <Loading>Loading PDFs…</Loading>
      ) : value.items.length === 0 ? (
        <div className="nl-panel space-y-3 text-center">
          <p className="text-[#BEBAB5]">
            {qParam
              ? `No ${levelTitle} match "${qParam}".`
              : "No PDFs available for this level yet."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {qParam && (
              <button
                type="button"
                className="nl-btn-outline"
                onClick={() => {
                  setDraftQuery("");
                  updateQuery("");
                }}
              >
                Clear search
              </button>
            )}
            <Link to="/pdf" className="nl-btn-outline">
              Change level
            </Link>
          </div>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-[#F8F4EA]/10">
            {value.items.map((pdf) => (
              <li key={pdf.public_resource_code}>
                <Link
                  to={`/pdf/${encodeURIComponent(pdf.public_resource_code)}`}
                  className="nl-row"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#141414]">
                      <img
                        src={resourceThumbnail(pdf)}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute right-1 bottom-1 grid h-5 w-5 place-items-center rounded bg-black/80 text-[#F1C66D]">
                        <FileText className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-display truncate text-base font-bold text-[#F8F4EA]">
                        {resourceTitle(pdf)}
                      </p>
                      <p className="text-sm text-[#BEBAB5]">
                        PDF · {levelLabel(pdf.jlpt_level)}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          <Pagination result={value} change={changePage} />
        </>
      )}
    </PageFrame>
  );
}
