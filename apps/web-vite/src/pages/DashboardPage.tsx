import { useState } from "react";
import { Clock, RefreshCw } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { PageFrame, Problem, RequireAccount } from "@/components/PageFrame";
import { signOut } from "@/lib/auth";
import { useSession } from "@/lib/session";

function Account() {
  const { user, refresh } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState<Error>();
  const [busy, setBusy] = useState(false);

  if (!user) return null;
  const approved = user.status === "approved" || user.status === "administrator";
  const banned = user.status === "banned";

  async function act(logout: boolean) {
    setBusy(true);
    setError(undefined);
    try {
      if (logout) {
        await signOut();
        navigate("/login", { replace: true });
      } else {
        await refresh();
      }
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageFrame
      title={approved ? "Approved account" : banned ? "Account suspended" : "Approval pending"}
      bannerImage="/images/japanese/nihongo-mori/hero.png"
      hideTitle
    >
      <div className="mx-auto flex max-w-md flex-col items-center space-y-4 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full border-2 border-[#F1C66D] text-[#F1C66D]">
          <Clock className="h-7 w-7" aria-hidden="true" />
        </span>

        <h1 className="font-display text-3xl font-bold text-[#F8F4EA]">
          {approved ? "Account approved" : banned ? "Access suspended" : "Approval pending"}
        </h1>
        <span className="h-0.5 w-16 bg-[#F1C66D]" aria-hidden="true" />

        <p className="text-sm text-[#BEBAB5]">
          {approved
            ? "Your account is eligible to access authorized lessons and PDFs."
            : banned
              ? "Access to protected resources has been suspended."
              : "Your account is waiting for review. Complete your Sri Lankan NIC registration for automatic approval."}
        </p>

        {error && (
          <div className="w-full text-left">
            <Problem error={error} />
          </div>
        )}

        <div className="w-full space-y-3 pt-2">
          {!approved && !banned && (
            <Link to="/register" className="nl-btn-gold w-full">
              Complete NIC registration
            </Link>
          )}
          {approved && (
            <Link to="/videos" className="nl-btn-primary w-full">
              Browse Video Library
            </Link>
          )}
          {user.status === "administrator" && user.role === "admin" && (
            <Link to="/admin" className="nl-btn-outline w-full">
              Admin overview
            </Link>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void act(false)}
            className="nl-btn-primary w-full"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Refresh status</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void act(true)}
            className="inline-flex min-h-11 items-center justify-center text-sm font-medium text-[#F1C66D] underline"
          >
            Sign out
          </button>
        </div>
      </div>
    </PageFrame>
  );
}

export default function AccountPage() {
  return (
    <RequireAccount>
      <Account />
    </RequireAccount>
  );
}
