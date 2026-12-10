"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronUp } from "lucide-react";
import LessonVideoCard from "./LessonVideoCard";

// Mock data based on the reference image
const chapters = [
  { id: "intro", title: "はじめに", isExpanded: false },
  { id: "1", title: "1 章", isExpanded: true },
  { id: "2", title: "2 章", isExpanded: false },
  { id: "3", title: "3 章", isExpanded: false },
  { id: "4", title: "4 章", isExpanded: false },
  { id: "5", title: "5 章", isExpanded: false },
  { id: "6", title: "6 章", isExpanded: false },
  { id: "7", title: "7 章", isExpanded: false },
  { id: "8", title: "8 章", isExpanded: false },
  { id: "9", title: "9 章", isExpanded: false },
];

const lessonsForChapter1 = [
  {
    index: 0,
    numberStr: "#01",
    title: "ムルタさん",
    duration: "00:07:42 秒",
    isLocked: false,
    image: "/images/japanese/lesson-hiragana.png",
  },
  {
    index: 1,
    numberStr: "#02",
    title: "Lesson 2",
    duration: "00:00:00",
    isLocked: false,
    image: "/images/japanese/lesson-n5-grammar.png",
  },
  {
    index: 2,
    numberStr: "#03",
    title: "Lesson 3",
    duration: "00:00:00",
    isLocked: false,
    image: "/images/japanese/lesson-kanji-starter.png",
  },
  {
    index: 3,
    numberStr: "#04",
    title: "Lesson 4",
    duration: "00:00:00",
    isLocked: false,
    image: "/images/japanese/lesson-daily-phrases.png",
  },
  {
    index: 4,
    numberStr: "#05",
    title: "Lesson 5",
    duration: "00:00:00",
    isLocked: false,
    image: "/images/japanese/lesson-hiragana.png",
  },
];

export default function ChapterAccordion() {
  const [expandedChapter, setExpandedChapter] = useState<string>("1");

  return (
    <div className="px-4 pb-6 space-y-2.5">
      {chapters.map((chapter) => {
        const isExpanded = expandedChapter === chapter.id;

        return (
          <div key={chapter.id} className="flex flex-col">
            {/* Accordion Header */}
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
              {/* Left - Chapter Title */}
              <span className="text-[13px] font-bold text-white tracking-wide">
                {chapter.title}
              </span>

              {/* Right - Progress & Icon */}
              <div className="flex items-center gap-4">
                {/* Progress bar container */}
                <div
                  className="flex items-center justify-between w-[90px] px-3 py-1 rounded-full"
                  style={{ background: "rgba(5,5,5,0.8)" }}
                >
                  <span className="text-[10px] font-bold text-white/50 w-full text-center tracking-wider">
                    0%
                  </span>
                </div>

                {isExpanded ? (
                  <ChevronUp className="w-[18px] h-[18px] text-[#C1121F]" strokeWidth={2.5} />
                ) : (
                  <ChevronDown className="w-[18px] h-[18px] text-[#C1121F]" strokeWidth={2.5} />
                )}
              </div>
            </motion.button>

            {/* Accordion Content */}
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
                    {chapter.id === "1" ? (
                      lessonsForChapter1.map((lesson) => (
                        <LessonVideoCard key={lesson.index} lesson={lesson} />
                      ))
                    ) : (
                      <div className="py-4 text-center text-white/40 text-[11px] font-medium tracking-wide">
                        Lessons coming soon...
                      </div>
                    )}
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
