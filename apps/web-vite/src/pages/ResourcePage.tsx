
import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchResource, resourceTitle } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";
import { Loading, PageFrame, Problem } from "@/components/PageFrame";
import { DownloadButton } from "@/components/MediaAccess";

export default function ResourcePage() {
  const { code = "" } = useParams();
  const { user } = useSession();
  const isAdmin = user?.status === "administrator" && user?.role === "admin";
  const sessionKey = `${user?.id ?? ""}:${user?.status ?? ""}`;
  const load = useCallback((signal: AbortSignal) => {
    void sessionKey;
    return fetchResource(code, signal);
  }, [code, sessionKey]);
  const { value, error } = useLoad(load);
  return <PageFrame title={value ? resourceTitle(value) : "Resource details"}>
    {error ? <Problem error={error} /> : !value ? <Loading /> :
      <section className="nl-panel space-y-4">
        {value.japanese_title && value.english_title && <p>{value.english_title}</p>}
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-white/60">Resource code</dt><dd>{value.public_resource_code}</dd></div>
          <div><dt className="text-white/60">Type</dt><dd className="uppercase">{value.resource_type}</dd></div>
          <div><dt className="text-white/60">JLPT</dt><dd>{[...new Set([value.jlpt_level, ...value.jlpt_levels])].filter(Boolean).join(", ") || "General"}</dd></div>
          <div><dt className="text-white/60">Category</dt><dd>{[value.category, value.subcategory].filter(Boolean).join(" · ") || "General"}</dd></div>
        </dl>
        {value.course && value.jlpt_level && <Link className="block text-[#C8A45D]" to={`/japanese/nihongo-mori/jlpt-${value.jlpt_level.toLowerCase()}/${encodeURIComponent(value.course.slug)}`}>{value.course.title || "Course"}</Link>}
        {(value.is_published || isAdmin) ? <div className="flex flex-wrap items-center gap-2">
          {!value.is_published && isAdmin && <span className="rounded bg-amber-500/20 px-2 py-1 text-xs text-amber-200">Admin preview (unpublished)</span>}
          <Link className="nl-button" to={value.resource_type === "pdf" ? "read" : "watch"}>
            {value.resource_type === "pdf" ? "Read online" : "Watch video"}
          </Link>
          <DownloadButton key={code} code={code} type={value.resource_type} available={value.download_available} />
        </div> : <p className="text-white/70">Media access is not available for this resource.</p>}
      </section>}
  </PageFrame>;
}
