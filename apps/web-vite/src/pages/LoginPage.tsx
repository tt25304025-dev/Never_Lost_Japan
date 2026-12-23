
import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { hasGoogleAuth, localSignIn, oauthReturn, safeReturn, setSyntheticUser, signInWithGoogle, type SyntheticUserKind } from "@/lib/auth";
import { useSession } from "@/lib/session";
import { Loading, Problem } from "@/components/PageFrame";

export default function LoginPage() {
  const [params] = useSearchParams();
  const [isCallback] = useState(() => params.has("code"));
  const [next] = useState(() => isCallback ? oauthReturn() : safeReturn(params.get("next")));
  const [actionError, setActionError] = useState<Error>();
  const [busy, setBusy] = useState(false);
  const { user, refresh, error } = useSession();

  useEffect(() => {
    if (params.has("error")) setActionError(new Error("Google sign-in was interrupted. Please try again."));
  }, [params]);

  if (user) return <Navigate replace to={user.status === "approved" || user.status === "administrator" ? next : "/account"} />;

  async function begin(kind?: SyntheticUserKind) {
    setActionError(undefined);
    setBusy(true);
    try {
      if (kind && localSignIn) {
        setSyntheticUser(kind);
        await refresh();
      } else await signInWithGoogle(next);
    } catch (problem) {
      setActionError(problem as Error);
    } finally {
      setBusy(false);
    }
  }

  return <main className="grid min-h-screen place-items-center bg-[#0a0a0a] px-4">
    <section className="nl-panel w-full max-w-md space-y-4">
      <Link className="text-sm text-[#C8A45D]" to="/">← Home</Link>
      <h1 className="text-xl font-bold">Sign in</h1>
      <p className="text-sm text-white/70">NeverLost Learning Platform</p>
      {isCallback && user === undefined && !error && <Loading>Completing Google sign-in…</Loading>}
      {isCallback && user === null && !actionError && <p role="alert">The Google session could not be restored. Please try again.</p>}
      {(error || actionError) && <Problem error={(actionError ?? error)!} />}
      <button type="button" disabled={!hasGoogleAuth || busy} onClick={() => void begin()}
        className="min-h-11 w-full rounded-lg bg-white px-4 font-semibold text-black disabled:opacity-50">Continue with Google</button>
      {!hasGoogleAuth && <p className="text-sm text-white/60">Google sign-in is currently unavailable.</p>}
      {localSignIn && <div className="grid grid-cols-2 gap-2">
        {(["student", "pending", "banned", "admin"] as const).map((kind) =>
          <button key={kind} className="nl-button capitalize" disabled={busy} onClick={() => void begin(kind)}>Local {kind}</button>)}
      </div>}
    </section>
  </main>;
}
