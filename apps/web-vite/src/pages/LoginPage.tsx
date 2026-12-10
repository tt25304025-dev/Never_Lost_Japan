import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  fetchCurrentUser,
  saveAuth,
  setSyntheticUser,
  signInWithGoogle,
  type AuthResponse,
  type SyntheticUserKind,
} from "@/lib/auth";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error("Invalid email or password");
      const data = (await res.json()) as AuthResponse;
      saveAuth(data);
      navigate(next);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Login failed";
      setError(
        msg === "Failed to fetch"
          ? "Cannot reach API — start the API on port 8787 (npm run dev:api)."
          : msg,
      );
    } finally {
      setLoading(false);
    }
  }

  async function onGoogle() {
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in unavailable");
    }
  }

  async function onSynthetic(kind: SyntheticUserKind) {
    setLoading(true);
    setError(null);
    try {
      setSyntheticUser(kind);
      await fetchCurrentUser();
      navigate(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Local sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-4">
      <div className="w-full max-w-md border border-white/10 rounded-2xl p-8 bg-[#111]">
        <h1 className="text-white text-xl font-bold mb-2">Sign in</h1>
        <p className="text-white/50 text-sm mb-6">NeverLost Learning Platform</p>

        <button
          type="button"
          onClick={() => void onGoogle()}
          className="w-full rounded-lg border border-white/15 bg-white text-black font-semibold py-3 text-sm mb-4"
        >
          Continue with Google
        </button>

        <div className="grid grid-cols-2 gap-2 mb-6">
          <button
            type="button"
            disabled={loading}
            onClick={() => void onSynthetic("student")}
            className="rounded-lg border border-[#C8A45D]/40 text-[#C8A45D] py-2.5 text-xs font-semibold disabled:opacity-50"
          >
            Local: Student
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onSynthetic("admin")}
            className="rounded-lg border border-[#C1121F]/40 text-[#C1121F] py-2.5 text-xs font-semibold disabled:opacity-50"
          >
            Local: Admin
          </button>
        </div>

        <p className="text-white/30 text-[11px] text-center mb-4">
          Local buttons send <code className="text-white/50">X-Test-User</code> for synthetic API auth.
        </p>

        <form onSubmit={onSubmit} className="space-y-4 border-t border-white/10 pt-6">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg bg-black border border-white/10 px-4 py-3 text-white text-sm"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg bg-black border border-white/10 px-4 py-3 text-white text-sm"
          />
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#C8A45D] text-black font-semibold py-3 text-sm disabled:opacity-50"
          >
            {loading ? "Signing in…" : "Sign in with email"}
          </button>
        </form>
        <p className="text-white/40 text-sm mt-6 text-center">
          No account?{" "}
          <Link to="/register" className="text-[#C8A45D]">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}