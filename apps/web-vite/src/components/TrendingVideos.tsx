
import { useCallback } from "react";
import { Link } from "react-router-dom";
import { resourceTitle, searchResources } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";

export default function FeaturedVideos() {
  const { user } = useSession();
  const sessionKey = `${user?.id ?? ""}:${user?.status ?? ""}`;
  const load = useCallback((signal: AbortSignal) => {
    void sessionKey;
    return searchResources({ type: "video", pageSize: 3 }, signal);
  }, [sessionKey]);
  const { value, error } = useLoad(load);
  return <section className="px-4 py-4 pb-6" aria-labelledby="featured-videos">
    <div className="rounded-2xl border border-white/[0.06] bg-[#0B0B0B]/40 p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id="featured-videos" className="text-sm font-bold tracking-[0.15em] uppercase" style={{ fontFamily: "'Cinzel', serif" }}>Videos</h2>
        <Link className="grid min-h-11 place-items-center text-sm text-[#F2787F]" to="/search?type=video">See all</Link>
      </div>
      {error && <p className="text-sm text-white/70">The video list is temporarily unavailable.</p>}
      {!error && !value && <p role="status" className="text-sm text-white/70">Loading videos…</p>}
      {value && !value.items.length && <p className="text-sm text-white/70">No videos have been published yet.</p>}
      <div className="grid gap-3 md:grid-cols-3">
        {value?.items.map((video) => <Link className="video-card flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.06] bg-[#101010]/50 p-2"
          to={"/resources/" + video.public_resource_code} key={video.public_resource_code}>
          <img src="/images/japanese/lesson-kanji-starter.png" alt="" loading="lazy" width="100" height="64" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
          <span className="min-w-0 break-words text-sm font-semibold">{resourceTitle(video)}</span>
        </Link>)}
      </div>
    </div>
  </section>;
}
