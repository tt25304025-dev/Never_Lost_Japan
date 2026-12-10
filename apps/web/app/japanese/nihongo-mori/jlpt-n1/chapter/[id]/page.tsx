"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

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
  const router = useRouter();
  const params = useParams();
  const id = String(params.id ?? "");

  useEffect(() => {
    const slug = LEGACY_CHAPTER_SLUGS[id];
    router.replace(
      slug
        ? `/japanese/nihongo-mori/jlpt-n1/${slug}`
        : "/japanese/nihongo-mori/jlpt-n1"
    );
  }, [id, router]);

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center text-white/40 text-sm">
      Redirecting...
    </div>
  );
}
