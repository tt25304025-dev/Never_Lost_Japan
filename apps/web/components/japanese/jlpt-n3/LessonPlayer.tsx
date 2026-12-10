"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { fetchLesson, type LessonResponse } from "@/lib/api";

type Props = {
  level: string;
  courseSlug: string;
  lessonId: number;
};

export default function LessonPlayer({ level, courseSlug, lessonId }: Props) {
  const [lesson, setLesson] = useState<LessonResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchLesson(level, courseSlug, lessonId)
      .then(setLesson)
      .catch((e) => setError(e.message));
  }, [level, courseSlug, lessonId]);

  const backHref = `/japanese/nihongo-mori/jlpt-${level.toLowerCase()}/${courseSlug}`;

  if (error) {
    return (
      <div className="px-4 py-10 text-center text-red-400 text-sm">
        {error}
      </div>
    );
  }

  if (!lesson) {
    return <div className="px-4 py-10 text-center text-white/40 text-sm">Loading video...</div>;
  }

  return (
    <div className="px-4 pb-8">
      <Link
        href={backHref}
        className="inline-flex items-center gap-2 text-[#C8A45D] text-sm mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {lesson.courseTitle}
      </Link>

      <h1 className="text-white text-[15px] font-bold mb-1">
        {lesson.numberStr} {lesson.title}
      </h1>
      <p className="text-white/50 text-[11px] mb-4">{lesson.sectionTitle}</p>

      {lesson.hasVideo && lesson.videoUrl ? (
        <div
          className="rounded-2xl overflow-hidden border border-[rgba(200,164,93,0.2)] bg-black"
          style={{ aspectRatio: "16/9" }}
        >
          <video
            key={lesson.videoUrl}
            src={lesson.videoUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full h-full object-contain bg-black"
          />
        </div>
      ) : (
        <div className="rounded-2xl p-8 text-center text-white/50 border border-white/10">
          No video available for this lesson.
        </div>
      )}
    </div>
  );
}
