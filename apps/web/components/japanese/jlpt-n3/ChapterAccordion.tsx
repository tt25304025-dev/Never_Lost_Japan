"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronUp } from "lucide-react";
import LessonVideoCard from "@/components/japanese/jlpt-n1/chapter/LessonVideoCard";
import { fetchCourse, type CourseResponse } from "@/lib/api";

type Props = {
  level: string;
  courseSlug: string;
};

export default function ChapterAccordionN3({ level, courseSlug }: Props) {
  const [data, setData] = useState<CourseResponse | null>(null);
  const [expandedChapter, setExpandedChapter] = useState<string>("1");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCourse(level, courseSlug)
      .then((res) => {
        setData(res);
        if (res.sections.length) {
          setExpandedChapter(res.sections[0].id);
        }
      })
      .catch((e) => setError(e.message));
  }, [level, courseSlug]);

  if (error) {
    return (
      <div className="px-4 py-6 text-center text-red-400 text-sm">
        Could not load lessons. Is the backend running?
      </div>
    );
  }

  if (!data) {
    return <div className="px-4 py-6 text-center text-white/40 text-sm">Loading chapters...</div>;
  }

  return (
    <div className="px-4 pb-6 space-y-2.5">
      {data.sections.map((chapter) => {
        const isExpanded = expandedChapter === chapter.id;

        return (
          <div key={chapter.id} className="flex flex-col">
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={() => setExpandedChapter(isExpanded ? "" : chapter.id)}
              className="flex items-center justify-between w-full p-4 rounded-xl"
              style={{
                background: "rgba(16,16,16,0.6)",
                border: isExpanded
                  ? "1px solid rgba(200,164,93,0.3)"
                  : "1px solid rgba(255,255,255,0.05)",
                boxShadow: isExpanded ? "0 0 15px rgba(193,18,31,0.15)" : "none",
              }}
            >
              <span className="text-[13px] font-bold text-white tracking-wide">
                {chapter.title}
                <span className="text-[#C8A45D] font-medium ml-2">{chapter.lessons.length}回</span>
              </span>
              <div className="flex items-center gap-4">
                {isExpanded ? (
                  <ChevronUp className="w-[18px] h-[18px] text-[#C1121F]" strokeWidth={2.5} />
                ) : (
                  <ChevronDown className="w-[18px] h-[18px] text-[#C1121F]" strokeWidth={2.5} />
                )}
              </div>
            </motion.button>

            <AnimatePresence initial={false}>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.4, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  <div className="pt-3 pb-2 space-y-0">
                    {chapter.lessons.map((lesson, index) => (
                      <LessonVideoCard
                        key={lesson.lessonId}
                        lesson={{
                          index,
                          numberStr: lesson.numberStr || `#${String(index + 1).padStart(2, "0")}`,
                          title: lesson.title,
                          duration: "—",
                          isLocked: false,
                          image: "/images/japanese/lesson-kanji-starter.png",
                        }}
                        href={`/japanese/nihongo-mori/jlpt-${level.toLowerCase()}/${courseSlug}/lesson/${lesson.lessonId}`}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
