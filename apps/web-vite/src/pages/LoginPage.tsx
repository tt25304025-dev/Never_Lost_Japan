import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import Header from "@/components/Header";
import { Loading, Problem } from "@/components/PageFrame";
import {
  hasGoogleAuth,
  localSignIn,
  oauthReturn,
  safeReturn,
  setSyntheticUser,
  signInWithGoogle,
  type SyntheticUserKind,
} from "@/lib/auth";
import { useSession } from "@/lib/session";

export default function LoginPage() {
  const [params] = useSearchParams();
  const [isCallback] = useState(() => params.has("code"));
  const [next] = useState(() =>
    isCallback ? oauthReturn() : safeReturn(params.get("next")),
  );
  const [actionError, setActionError] = useState<Error>();
  const [busy, setBusy] = useState(false);
  const { user, refresh, error } = useSession();

  useEffect(() => {
    if (params.has("error")) {
      setActionError(new Error("Google sign-in was interrupted. Please try again."));
    }
  }, [params]);

  if (user) {
    return (
      <Navigate
        replace
        to={
          user.status === "approved" || user.status === "administrator"
            ? next
            : "/account"
        }
      />
    );
  }

  async function begin(kind?: SyntheticUserKind) {
    setActionError(undefined);
    setBusy(true);
    try {
      if (kind && localSignIn) {
        setSyntheticUser(kind);
        await refresh();
      } else {
        await signInWithGoogle(next);
      }
    } catch (problem) {
      setActionError(problem as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#F8F4EA]">
      <Header />
      <main id="main-content" className="mx-auto flex max-w-md flex-col items-center px-4 pt-16 pb-12 text-center">
        <div className="relative -mx-4 mb-6 h-56 w-[calc(100%+2rem)] overflow-hidden sm:mx-0 sm:mt-4 sm:w-full sm:rounded-2xl">
          <img
            src="/images/hero-mobile.webp"
            alt="NeverLost Japan"
            className="h-full w-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(8,8,8,0.1) 0%, rgba(8,8,8,0.6) 65%, #080808 100%)",
            }}
          />
        </div>

        <h1 className="font-display text-3xl font-bold text-[#F8F4EA]">Welcome back</h1>
        <span className="my-3 h-0.5 w-16 bg-[#F1C66D]" aria-hidden="true" />
        <p className="mb-6 text-sm text-[#BEBAB5]">
          Sign in to continue learning Japanese.
        </p>

        {isCallback && user === undefined && !error && (
          <Loading>Completing Google sign-in…</Loading>
        )}
        {isCallback && user === null && !actionError && (
          <p role="alert" className="mb-4 text-sm text-[#FF4D63]">
            The Google session could not be restored. Please try again.
          </p>
        )}
        {(error || actionError) && (
          <div className="mb-4 w-full">
            <Problem error={(actionError ?? error)!} />
          </div>
        )}

        <button
          type="button"
          disabled={!hasGoogleAuth || busy}
          onClick={() => void begin()}
          className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-white px-4 font-semibold text-[#080808] shadow transition hover:bg-white/90 disabled:opacity-50"
        >
          <span className="text-lg font-bold text-[#4285F4]" aria-hidden="true">
            G
          </span>
          <span>Continue with Google</span>
        </button>

        {!hasGoogleAuth && (
          <p className="mt-3 text-sm text-[#BEBAB5]">
            Google sign-in is currently unavailable.
          </p>
        )}

        {localSignIn && (
          <div className="mt-6 grid w-full grid-cols-2 gap-2 border-t border-[#F8F4EA]/10 pt-4">
            {(["student", "pending", "banned", "admin"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                className="nl-button capitalize"
                disabled={busy}
                onClick={() => void begin(kind)}
              >
                Local {kind}
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
