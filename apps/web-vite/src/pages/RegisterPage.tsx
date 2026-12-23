import { useCallback, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiError, fetchMyRegistration, submitRegistration } from "@/lib/api";
import { hasGoogleAuth, localSignIn, setSyntheticUser, signInWithGoogle, type SyntheticUserKind } from "@/lib/auth";
import { checkNicHint, formatValidationReason, maskNicDisplay } from "@/lib/nic";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";
import { Loading, PageFrame, Problem } from "@/components/PageFrame";

export default function RegisterPage() {
  const { user, refresh, error: sessionError } = useSession();
  const [nic, setNic] = useState("");
  const [manualReview, setManualReview] = useState(false);
  const [manualReason, setManualReason] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<Error>();
  const [justAutoApproved, setJustAutoApproved] = useState(false);

  const loadReg = useCallback(
    (signal: AbortSignal) => (user ? fetchMyRegistration(signal) : Promise.resolve(null)),
    [user],
  );
  const regState = useLoad(loadReg);
  const registration = regState.value?.registration ?? null;

  const nicHint = manualReview ? null : checkNicHint(nic);

  async function handleGoogleLogin(kind?: SyntheticUserKind) {
    setSubmitError(undefined);
    setBusy(true);
    try {
      if (kind && localSignIn) {
        setSyntheticUser(kind);
        await refresh();
      } else {
        await signInWithGoogle("/register");
      }
    } catch (err) {
      setSubmitError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError(undefined);
    if (!termsAccepted) {
      setSubmitError(new Error("Please accept the Terms and Privacy Policy before continuing."));
      return;
    }
    setBusy(true);
    try {
      const res = await submitRegistration({
        nic: manualReview ? "" : nic,
        manualReview,
        reason: manualReview ? manualReason.trim() || "manual_review_requested" : undefined,
        termsAccepted,
      });
      setJustAutoApproved(res.autoApproved);
      await refresh();
    } catch (err) {
      setSubmitError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  const isRetryableError =
    submitError instanceof TypeError ||
    (submitError instanceof ApiError && (submitError.status >= 500 || submitError.status === 429));

  return (
    <PageFrame title="Complete Your Registration">
      <section className="nl-panel max-w-xl space-y-5">
        <p className="text-sm leading-relaxed text-white/80">
          Never Lost Japan is a Japanese learning platform for the Sri Lankan community worldwide. Please enter your Sri Lankan National Identity Card number to complete your registration.
        </p>

        {sessionError && <Problem error={sessionError} />}

        {user === undefined && <Loading>Checking your session…</Loading>}

        {user === null && (
          <div className="space-y-4">
            <p className="text-sm text-white/75">
              Step 1: Sign in with your Google account to begin registration.
            </p>
            {submitError && <Problem error={submitError} />}
            <button
              type="button"
              disabled={!hasGoogleAuth || busy}
              onClick={() => void handleGoogleLogin()}
              className="min-h-11 w-full rounded-lg bg-white px-4 font-semibold text-black disabled:opacity-50"
            >
              Continue with Google
            </button>
            {!hasGoogleAuth && (
              <p className="text-sm text-white/60">Google sign-in is currently unavailable.</p>
            )}
            {localSignIn && (
              <div className="grid grid-cols-2 gap-2">
                {(["student", "pending", "banned", "admin"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className="nl-button capitalize"
                    disabled={busy}
                    onClick={() => void handleGoogleLogin(kind)}
                  >
                    Local {kind}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {user && (
          <>
            <div className="rounded-lg border border-white/10 bg-black/30 p-3.5 text-sm">
              <p className="text-xs uppercase tracking-wider text-white/60">Signed in Google Account</p>
              <p className="mt-1 break-words font-semibold text-white">{user.fullName}</p>
              <p className="break-all text-white/70">{user.email}</p>
            </div>

            {user.status === "banned" ? (
              <div className="space-y-3 rounded-lg border border-red-400/30 bg-red-950/20 p-4">
                <h2 className="text-lg font-semibold text-red-300">Account banned</h2>
                <p className="text-sm text-white/80">
                  Access to this account has been suspended. Registration cannot be completed for a banned account.
                </p>
                <Link className="nl-button inline-flex" to="/account">Account status</Link>
              </div>
            ) : user.status === "approved" || user.status === "administrator" ? (
              <div className="space-y-4 rounded-lg border border-emerald-400/30 bg-emerald-950/20 p-4" role="status">
                <h2 className="text-lg font-semibold text-emerald-300">
                  {justAutoApproved ? "Registration approved automatically" : "Account already approved"}
                </h2>
                <p className="text-sm text-white/80">
                  {justAutoApproved
                    ? "Your Sri Lankan NIC was validated and your account is now approved. You have immediate access to lessons and study materials."
                    : "Your account is already approved. You do not need to enter your NIC again."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link className="nl-button" to="/japanese/nihongo-mori">Go to courses</Link>
                  <Link className="nl-button" to="/dashboard">Go to dashboard</Link>
                </div>
              </div>
            ) : (
              <>
                {registration?.validationStatus === "pending_review" && (
                  <div className="space-y-2 rounded-lg border border-amber-400/30 bg-amber-950/20 p-4" role="status">
                    <h2 className="text-base font-semibold text-[#C8A45D]">Pending admin review</h2>
                    <p className="text-sm text-white/85">
                      We couldn&apos;t automatically validate your registration details. Your account is pending admin review. Please wait for approval.
                    </p>
                    <p className="text-xs text-white/65">
                      Submitted NIC: {maskNicDisplay(registration.nicLast4, registration.nicFormat)} · Reason: {formatValidationReason(registration.validationReason)}
                    </p>
                  </div>
                )}

                {registration?.validationStatus === "correction_requested" && (
                  <div className="space-y-2 rounded-lg border border-amber-400/40 bg-amber-950/30 p-4" role="alert">
                    <h2 className="text-base font-semibold text-[#C8A45D]">Correction requested</h2>
                    <p className="text-sm text-white/85">
                      {registration.validationReason || "An administrator asked you to correct and resubmit your NIC details."}
                    </p>
                  </div>
                )}

                {registration?.validationStatus === "rejected" && (
                  <div className="space-y-2 rounded-lg border border-red-400/30 bg-red-950/20 p-4" role="alert">
                    <h2 className="text-base font-semibold text-red-300">Registration not approved</h2>
                    <p className="text-sm text-white/85">
                      {registration.validationReason || "Your previous registration submission was rejected by an administrator."}
                    </p>
                  </div>
                )}

                <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
                  <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-white/75">
                    Why we ask for your NIC: Never Lost Japan is built for the Sri Lankan student community worldwide. Your NIC number is validated to confirm format and prevent duplicate registrations. Raw NIC numbers are never stored in plaintext.
                  </div>

                  {!manualReview && (
                    <label className="nl-label">
                      Sri Lankan NIC number
                      <input
                        className="nl-input"
                        type="text"
                        inputMode="text"
                        autoComplete="off"
                        maxLength={20}
                        placeholder="e.g. 951234567V or 199512304567"
                        value={nic}
                        onChange={(e) => setNic(e.target.value)}
                        required={!manualReview}
                      />
                    </label>
                  )}

                  {nicHint && (
                    <p
                      role="status"
                      className={`text-xs ${nicHint.valid ? "text-emerald-300" : "text-amber-300"}`}
                    >
                      {nicHint.message}
                    </p>
                  )}

                  <label className="flex cursor-pointer items-start gap-2.5 text-sm text-white/80">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-[#C8A45D]"
                      checked={manualReview}
                      onChange={(e) => setManualReview(e.target.checked)}
                    />
                    <span>I don&apos;t have a standard NIC or need manual admin review</span>
                  </label>

                  {manualReview && (
                    <label className="nl-label">
                      Reason for manual review (optional)
                      <input
                        className="nl-input"
                        type="text"
                        maxLength={300}
                        placeholder="Briefly describe your eligibility circumstances"
                        value={manualReason}
                        onChange={(e) => setManualReason(e.target.value)}
                      />
                    </label>
                  )}

                  <label className="flex cursor-pointer items-start gap-2.5 text-sm text-white/85">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-[#C8A45D]"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                    />
                    <span>
                      I accept the Never Lost Japan Terms of Use and Privacy Policy for NIC verification.
                    </span>
                  </label>

                  {submitError && (
                    <div role="alert" className="rounded-xl border border-red-400/30 p-3 text-sm text-red-200">
                      {isRetryableError
                        ? "Temporary connection or server issue while checking your registration. Please try again in a moment."
                        : submitError.message}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={busy || (!manualReview && !nic.trim())}
                      className="min-h-11 rounded-lg bg-[#C8A45D] px-5 font-semibold text-black transition hover:bg-[#D4B76A] disabled:opacity-50"
                    >
                      {busy ? "Validating…" : manualReview ? "Submit for Manual Review" : "Complete Registration"}
                    </button>
                    <Link className="nl-button" to="/account">Account status</Link>
                  </div>
                </form>
              </>
            )}
          </>
        )}
      </section>
    </PageFrame>
  );
}
