
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ApiError, mediaSource, renewMediaSource } from "@/lib/api";
import { useSession } from "@/lib/session";
import { Loading, Problem } from "./PageFrame";

export function AccessMedia({ code, operation, children }: {
  code: string; operation: "watch" | "read"; children: (source: string) => ReactNode;
}) {
  const { user, error } = useSession();
  const { pathname, search } = useLocation();
  const approved = user?.status === "approved" || user?.status === "administrator";
  if (error) return <Problem error={error} />;
  if (user === undefined) return <Loading>Checking access…</Loading>;
  if (!user) return <div className="nl-panel space-y-3">
    <p>Sign in to access this resource.</p>
    <Link className="nl-button" to={"/login?next=" + encodeURIComponent(pathname + search)}>Sign in</Link>
  </div>;
  if (!approved) return <div className="nl-panel space-y-3">
    <p>{user.status === "banned" ? "Your account is banned." : "Your account is pending approval."}</p>
    <Link className="nl-button" to="/account">Account status</Link>
  </div>;
  return <AuthorizedSource key={code + operation + user.id} code={code} operation={operation}>{children}</AuthorizedSource>;
}

function AuthorizedSource({ code, operation, children }: {
  code: string; operation: "watch" | "read"; children: (url: string) => ReactNode;
}) {
  const [state, setState] = useState<{ source?: string; error?: Error }>({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let release: (() => void) | undefined;
    let renewTimer = 0;
    const scheduleRenewal = (source: string, expiresInSeconds: number, retried = false) => {
      if (!expiresInSeconds || expiresInSeconds < 40) return;
      renewTimer = window.setTimeout(() => {
        renewMediaSource(code, source, controller.signal, operation).then((media) => {
          if (controller.signal.aborted) { media.release(); return; }
          release?.();
          release = media.release;
          setState({ source: media.url });
          scheduleRenewal(media.url, media.expiresInSeconds);
        }, () => {
          if (!controller.signal.aborted && !retried) scheduleRenewal(source, 40, true);
        });
      }, Math.max(5, expiresInSeconds - 30) * 1000);
    };
    // Schedule after the current render so a cancelled mount never requests a grant.
    const timer = window.setTimeout(() => {
      mediaSource(code, operation, controller.signal).then((media) => {
        if (controller.signal.aborted) { media.release(); return; }
        release = media.release;
        setState({ source: media.url });
        scheduleRenewal(media.url, media.expiresInSeconds);
      }, (error: Error) => { if (!controller.signal.aborted) setState({ error }); });
    }, 0);
    return () => { clearTimeout(timer); clearTimeout(renewTimer); controller.abort(); release?.(); };
  }, [code, operation, attempt]);
  if (!state.error) return state.source ? children(state.source) : <Loading>Loading authorized media…</Loading>;
  const canRetry = !(state.error instanceof ApiError) || state.error.status >= 429;
  return <div className="space-y-3">
    <Problem error={state.error} />
    {canRetry && <button className="nl-button" onClick={() => { setState({}); retry((i) => i + 1); }}>Try again</button>}
  </div>;
}

export function DownloadButton({ code, type, available }: {
  code: string; type: "video" | "pdf"; available?: boolean;
}) {
  const { user } = useSession();
  const [error, setError] = useState<Error>();
  const [busy, setBusy] = useState(false);
  const download = useCallback(async () => {
    setBusy(true);
    setError(undefined);
    try {
      const media = await mediaSource(code, "download");
      const a = document.createElement("a");
      a.href = media.url;
      a.download = code + (type === "video" ? ".webm" : ".pdf");
      a.rel = "noreferrer";
      a.target = "_blank";
      a.click();
      window.setTimeout(media.release, 10000);
    } catch (failure) { setError(failure as Error); }
    finally { setBusy(false); }
  }, [code, type]);
  if (user?.status !== "approved" && user?.status !== "administrator") return null;
  return <div className="space-y-2">
    <button className="nl-button" disabled={busy || !available} onClick={() => void download()}>
      {busy ? "Authorizing…" : type === "video" ? "Download video" : "Download PDF"}
    </button>
    {!available && <p className="text-sm text-white/70">Download is unavailable for this resource.</p>}
    {error && <Problem error={error} />}
  </div>;
}
