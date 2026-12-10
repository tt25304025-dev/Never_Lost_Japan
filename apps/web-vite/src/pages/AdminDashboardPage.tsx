import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchAdminStatistics, type AdminStatistics } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [stats, setStats] = useState<AdminStatistics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate("/login?next=/admin", { replace: true });
      return;
    }
    fetchAdminStatistics()
      .then(setStats)
      .catch((e) => setError(e instanceof Error ? e.message : "Admin access denied"));
  }, [user, navigate]);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white px-4 py-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-xl font-bold">Admin dashboard</h1>
          <p className="text-white/50 text-sm">
            Platform overview (requires admin synthetic user or Supabase admin)
          </p>
        </div>
        <Link to="/dashboard" className="text-[#C8A45D] text-sm border border-[#C8A45D]/30 px-4 py-2 rounded-lg">
          Learner dashboard
        </Link>
      </div>

      {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

      {stats && (
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Users"
            value={String(stats.totalUsers)}
            detail={`${stats.dailyActiveUsers} active today`}
          />
          <StatCard
            label="Resources"
            value={String(stats.resources.total)}
            detail={`${stats.resources.published} published · ${stats.resources.pdfs} PDFs`}
          />
          <StatCard
            label="Video opens today"
            value={String(stats.authorizedVideoOpensToday)}
            detail="Authorized access grants"
          />
          <StatCard
            label="Video opens total"
            value={String(stats.authorizedVideoOpensTotal)}
            detail="All time"
          />
        </div>
      )}

      {!stats && !error && <p className="text-white/40 text-sm">Loading admin statistics…</p>}
    </div>
  );
}

function StatCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="border border-white/10 rounded-xl p-5 bg-[#111]">
      <p className="text-white/50 text-xs uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-bold text-[#C8A45D] mt-2">{value}</p>
      <p className="text-white/40 text-xs mt-1">{detail}</p>
    </div>
  );
}