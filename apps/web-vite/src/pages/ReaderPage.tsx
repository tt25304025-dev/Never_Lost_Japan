
import { lazy, Suspense, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchResource, resourceTitle } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";
import { AccessMedia, DownloadButton } from "@/components/MediaAccess";
import { Loading, PageFrame, Problem } from "@/components/PageFrame";
import VideoPlayer from "@/components/video/VideoJsPlayer";

const PdfViewer = lazy(() => import("@/components/PdfViewer"));

export default function ReaderPage({ operation }: { operation: "read" | "watch" }) {
  const { code = "" } = useParams();
  const { user } = useSession();
  const sessionKey = `${user?.id ?? ""}:${user?.status ?? ""}`;
  const load = useCallback((signal: AbortSignal) => {
    void sessionKey;
    return fetchResource(code, signal);
  }, [code, sessionKey]);
  const { value, error } = useLoad(load);
  const title = value ? resourceTitle(value) : operation === "read" ? "PDF reader" : "Video player";
  return <PageFrame title={title}>
    <Link className="text-sm text-[#C8A45D]" to={"/resources/" + encodeURIComponent(code)}>← Resource details</Link>
    {error ? <Problem error={error} /> : !value ? <Loading /> :
      value.resource_type !== (operation === "read" ? "pdf" : "video") ? <p role="alert">This media format is not supported here.</p> :
      <AccessMedia code={code} operation={operation}>{(url) => <>
        <DownloadButton code={code} type={value.resource_type} available={value.download_available} />
        {operation === "read" ?
          <Suspense fallback={<Loading>Loading PDF reader…</Loading>}><PdfViewer key={url} source={url} /></Suspense> :
          <VideoPlayer src={url} title={title} />}
      </>}</AccessMedia>}
  </PageFrame>;
}
