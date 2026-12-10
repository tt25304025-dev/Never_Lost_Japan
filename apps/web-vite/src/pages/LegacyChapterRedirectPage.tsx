import { useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
const LEGACY_CHAPTER_SLUGS: Record<string, string> = {
  "1": "kanji",
  "2": "vocabulary",
  "3": "grammar",
  "4": "reading",
  "5": "listening",
  "6": "test",
  "7": "finaltest_N1",
};

export default function LegacyChapterRedirect() {
  const navigate = useNavigate();
  const params = useParams();
  const id = String(params.id ?? "");

  useEffect(() => {
    const slug = LEGACY_CHAPTER_SLUGS[id];
    navigate(
      slug
        ? `/japanese/nihongo-mori/jlpt-n1/${slug}`
        : "/japanese/nihongo-mori/jlpt-n1",
      { replace: true },
    );
  }, [id, navigate]);

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center text-white/40 text-sm">
      Redirecting...
    </div>
  );
}
