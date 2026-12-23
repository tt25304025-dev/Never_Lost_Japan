
import { useState } from "react";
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
      } else await refresh();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return <PageFrame title="Account status">
    <section className="nl-panel max-w-xl space-y-4">
      <p className="break-words font-semibold">{user.fullName}</p>
      <p className="break-all text-sm text-white/70">{user.email}</p>
      <h2 className="text-lg font-semibold text-[#C8A45D]">
        {approved ? "Approved account" : banned ? "Account banned" : "Pending approval"}
      </h2>
      <p className="text-sm text-white/75">
        {approved ? "Your account is eligible to access authorized lessons and PDFs." :
          banned ? "Access to protected resources has been suspended." :
          "Complete your Sri Lankan NIC registration for automatic approval, or wait for an administrator to review your eligibility."}
      </p>
      {error && <Problem error={error} />}
      <div className="flex flex-wrap gap-2">
        {!approved && !banned && <Link className="nl-button" to="/register">Complete NIC registration</Link>}
        {approved && <Link className="nl-button" to="/japanese/nihongo-mori">Browse courses</Link>}
        {user.status === "administrator" && user.role === "admin" && <Link className="nl-button" to="/admin">Admin panel</Link>}
        <button className="nl-button" disabled={busy} onClick={() => void act(false)}>Refresh status</button>
        <button className="nl-button" disabled={busy} onClick={() => void act(true)}>Sign out</button>
      </div>
    </section>
  </PageFrame>;
}

export default function AccountPage() {
  return <RequireAccount><Account /></RequireAccount>;
}
