import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { clearAuth, getStoredUser } from "@/lib/auth";
import { fetchJlptLevel, type JlptCourse } from "@/lib/api";

const LEVELS = ["N1", "N2", "N3"] as const;

export default function DashboardPage() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [courses, setCourses] = useState<Record<string, JlptCourse[]>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
      return;
    }
    Promise.all(LEVELS.map((l) => fetchJlptLevel(l)))
      .then((results) => {
        const map: Record<string, JlptCourse[]> = {};
        results.forEach((r) => {
          map[r.level] = r.courses;
        });
        setCourses(map);
      })
      .catch((e) => setError(e.message));
  }, [user, navigate]);

  function logout() {
    clearAuth();
    navigate("/login");
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white px-4 py-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-xl font-bold">Welcome, {user.fullName}</h1>
          <p className="text-white/50 text-sm">{user.email}</p>
        </div>
        <button onClick={logout} className="text-sm text-[#C8A45D] border border-[#C8A45D]/30 px-4 py-2 rounded-lg">
          Sign out
        </button>
      </div>

      {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

      {LEVELS.map((level) => (
        <section key={level} className="mb-10">
          <h2 className="text-[#C8A45D] font-bold mb-4">JLPT {level}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(courses[level] || []).map((c) => (
              <Link
                key={c.slug}
                to={`/japanese/nihongo-mori/jlpt-${level.toLowerCase()}/${c.slug}`}
                className="block border border-white/10 rounded-xl p-4 hover:border-[#C8A45D]/40 transition"
              >
                <p className="font-semibold text-sm">{c.title}</p>
                <p className="text-white/40 text-xs mt-1">
                  {c.lessonCount} lessons · {c.videoCount} videos
                </p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
