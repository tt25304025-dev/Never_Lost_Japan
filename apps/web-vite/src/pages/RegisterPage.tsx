import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import { saveAuth, type AuthResponse } from "@/lib/auth";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Registration failed");
      }
      const data = (await res.json()) as AuthResponse;
      saveAuth(data);
      navigate("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Registration failed";
      setError(
        msg === "Failed to fetch"
          ? "Cannot reach API — start the API on port 8787 (npm run dev:api)."
          : msg,
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-4">
      <div className="w-full max-w-md border border-white/10 rounded-2xl p-8 bg-[#111]">
        <h1 className="text-white text-xl font-bold mb-2">Create account</h1>
        <p className="text-white/50 text-sm mb-6">Join NeverLost Learning</p>
        <form onSubmit={onSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            className="w-full rounded-lg bg-black border border-white/10 px-4 py-3 text-white text-sm"
          />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-lg bg-black border border-white/10 px-4 py-3 text-white text-sm"
          />
          <input
            type="password"
            placeholder="Password (min 8 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
            className="w-full rounded-lg bg-black border border-white/10 px-4 py-3 text-white text-sm"
          />
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#C8A45D] text-black font-semibold py-3 text-sm disabled:opacity-50"
          >
            {loading ? "Creating…" : "Register"}
          </button>
        </form>
        <p className="text-white/40 text-sm mt-6 text-center">
          Already have an account?{" "}
          <Link to="/login" className="text-[#C8A45D]">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
