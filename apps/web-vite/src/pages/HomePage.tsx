import { useCallback, useState, type FormEvent } from "react";
import { ChevronRight, FileText, Play, Search, SlidersHorizontal } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import { learner, resourceTitle } from "@/lib/api";
import { levelLabel, resourceDetailPath, resourceThumbnail } from "@/lib/levels";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";

export default function HomePage() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { user } = useSession();
  const sessionKey = `${user?.id ?? "guest"}:${user?.status ?? "guest"}`;

  const loadContinue = useCallback(
    (signal: AbortSignal) => {
      void sessionKey;
      return learner.continueLearning(signal);
    },
    [sessionKey],
  );
  const { value } = useLoad(loadContinue);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}&type=all` : "/search");
  }

  const continueItems = value?.items ?? [];
  const recentItems = value?.recent ?? [];
  const hasContinue = continueItems.length > 0;

  return (
    <div className="min-h-screen bg-[#080808] text-[#F8F4EA]">
      <Header />

      <main id="main-content" className="pt-16 pb-24">
        {/* Single Global Search Bar */}
        <div className="mx-auto max-w-5xl px-4">
          <form onSubmit={handleSearch} className="mt-3 mb-3">
            <div className="flex items-center gap-2 rounded-full border border-[#F8F4EA]/18 bg-[#141414] px-3.5 py-1.5">
              <Search className="h-5 w-5 shrink-0 text-[#C81028]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search videos and PDFs"
                aria-label="Search videos and PDFs"
                className="min-h-10 w-full bg-transparent text-sm text-[#F8F4EA] placeholder:text-[#BEBAB5] focus:outline-none"
              />
              <Link
                to="/search"
                aria-label="Open search filters"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#BEBAB5] hover:bg-[#1c1c1c] hover:text-[#F8F4EA]"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </form>
        </div>

        {/* Original NeverLost Japan Full-Width Cinematic Hero */}
        <section aria-label="Welcome" className="relative w-full overflow-hidden">
          <div className="relative aspect-[5/4] min-h-[260px] w-full sm:aspect-auto sm:h-[380px] md:h-[420px] lg:h-[500px]">
            <picture className="block h-full w-full">
              <source media="(max-width: 600px)" srcSet="/images/hero-mobile.webp" type="image/webp" />
              <source srcSet="/images/hero-desktop.webp" type="image/webp" />
              <img
                fetchPriority="high"
                src="/images/hero-bg.png"
                alt="NeverLost Japan — Sri Lanka and Japan cultural bridge with Tech Titans emblem"
                className="h-full w-full object-cover object-[center_22%]"
              />
            </picture>
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-14"
              style={{
                background:
                  "linear-gradient(180deg, rgba(8,8,8,0.45) 0%, transparent 100%)",
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, transparent 0%, rgba(8,8,8,0.18) 42%, rgba(8,8,8,0.62) 68%, rgba(8,8,8,0.92) 86%, #080808 100%)",
              }}
            />
          </div>

          <div className="relative z-10 mx-auto -mt-16 max-w-5xl px-4 pb-2 text-center sm:-mt-20">
            <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-wide text-[#F8F4EA] uppercase sm:text-4xl">
              NEVER FEEL
              <br />
              LOST IN <span className="text-[#C81028]">JAPAN</span>
            </h1>

            <p className="mt-2.5 text-[11px] leading-relaxed font-light tracking-[0.1em] text-[#BEBAB5] uppercase sm:text-xs">
              LEARN JAPANESE TOGETHER
              <br />
              WITH THE SRI LANKAN COMMUNITY
            </p>

            {/* Side-by-side compact primary actions */}
            <div className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-3">
              <Link
                to="/videos"
                className="nl-btn-primary px-2.5 text-[13px] font-semibold whitespace-nowrap sm:px-3 sm:text-sm"
              >
                <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                <span>Video Library</span>
              </Link>
              <Link
                to="/pdf"
                className="nl-btn-gold px-2.5 text-[13px] font-semibold whitespace-nowrap sm:px-3 sm:text-sm"
              >
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>PDF Library</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Continue Learning or Recently Added */}
        <section aria-labelledby="home-list-heading" className="mx-auto mt-6 max-w-5xl px-4">
          <div className="mb-2 flex items-center justify-between border-b border-[#F8F4EA]/10 pb-2">
            <h2
              id="home-list-heading"
              className="font-display text-xl font-bold text-[#F8F4EA]"
            >
              {hasContinue ? "Continue Learning" : "Recently Added"}
            </h2>
            <Link
              to={user ? "/profile/history" : "/search"}
              className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-[#F1C66D] hover:underline"
            >
              <span>{user ? "History" : "Browse all"}</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {hasContinue ? (
            <ul className="divide-y divide-[#F8F4EA]/10">
              {continueItems.map(({ state, resource }) => {
                const isPdf = resource.resource_type === "pdf";
                const progressText = isPdf
                  ? `Page ${state.resumePage}`
                  : state.resumePositionSeconds > 0
                    ? `Resume ${Math.floor(state.resumePositionSeconds / 60)}:${String(state.resumePositionSeconds % 60).padStart(2, "0")}`
                    : "In progress";
                return (
                  <li key={resource.public_resource_code}>
                    <Link
                      to={resourceDetailPath(resource)}
                      className="nl-row"
                    >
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
                            {levelLabel(resource.jlpt_level)} · {isPdf ? "PDF" : "Video"} · {progressText}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-[#BEBAB5]" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : recentItems.length > 0 ? (
            <ul className="divide-y divide-[#F8F4EA]/10">
              {recentItems.map((resource) => {
                const isPdf = resource.resource_type === "pdf";
                return (
                  <li key={resource.public_resource_code}>
                    <Link
                      to={resourceDetailPath(resource)}
                      className="nl-row"
                    >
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
          ) : (
            <p className="py-6 text-center text-sm text-[#BEBAB5]">
              Start exploring the Video Library or PDF Library above to track your progress here.
            </p>
          )}
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
