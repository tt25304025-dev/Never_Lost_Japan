"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { Play, ChevronRight, BookOpen } from "lucide-react";

interface LessonData {
  title: string;
  image: string;
  lessonCount: number;
  progress: number;
}

const lessons: LessonData[] = [
  {
    title: "Hiragana Mastery",
    image: "/images/japanese/lesson-hiragana.png",
    lessonCount: 24,
    progress: 30,
  },
  {
    title: "N5 Basic Grammar",
    image: "/images/japanese/lesson-n5-grammar.png",
    lessonCount: 18,
    progress: 45,
  },
  {
    title: "Daily Japanese Phrases",
    image: "/images/japanese/lesson-daily-phrases.png",
    lessonCount: 30,
    progress: 25,
  },
  {
    title: "Kanji Starter",
    image: "/images/japanese/lesson-kanji-starter.png",
    lessonCount: 28,
    progress: 15,
  },
];

function LessonCard({ lesson, index }: { lesson: LessonData; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, delay: 0.5 + index * 0.08 }}
      className="shrink-0 w-[145px] rounded-xl overflow-hidden border border-[rgba(200,164,93,0.08)]"
      style={{
        background: "linear-gradient(145deg, rgba(22,22,22,0.6), rgba(11,11,11,0.8))",
      }}
      id={`continue-lesson-${index}`}
    >
      {/* Image Container */}
      <div className="relative w-full h-[100px] overflow-hidden">
        <Image
          src={lesson.image}
          alt={lesson.title}
          fill
          className="object-cover"
          sizes="145px"
          quality={80}
        />
        {/* Dark overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

        {/* Play button */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          className="absolute bottom-2 right-2 w-7 h-7 rounded-full flex items-center justify-center"
          style={{
            background: "rgba(177,18,38,0.8)",
            boxShadow: "0 0 10px rgba(177,18,38,0.4)",
          }}
        >
          <Play className="w-3 h-3 text-white fill-white ml-[1px]" />
        </motion.button>
      </div>

      {/* Info */}
      <div className="p-2.5 pt-2">
        <h4 className="text-[11px] font-semibold text-white leading-tight truncate">
          {lesson.title}
        </h4>
        <p className="text-[9px] text-white/35 mt-0.5 font-medium">
          {lesson.lessonCount} Lessons
        </p>

        {/* Progress bar */}
        <div className="flex items-center gap-2 mt-2">
          <div className="flex-1 h-[3px] bg-white/[0.06] rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${lesson.progress}%` }}
              transition={{ duration: 0.8, delay: 0.7 + index * 0.1 }}
              className="h-full rounded-full"
              style={{
                background: "linear-gradient(90deg, #B11226, #D41B2E)",
                boxShadow: "0 0 6px rgba(177,18,38,0.4)",
              }}
            />
          </div>
          <span className="text-[9px] text-white/40 font-medium shrink-0">
            {lesson.progress}%
          </span>
        </div>
      </div>
    </motion.div>
  );
}

export default function ContinueLearning() {
  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.45 }}
      className="mb-8"
      id="continue-learning-section"
    >
      {/* Section Header */}
      <div className="flex items-center justify-between px-4 mb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-white/60" strokeWidth={2} />
          <h2
            className="text-[14px] font-bold tracking-[0.1em] text-white uppercase"
            style={{ fontFamily: "'Cinzel', serif" }}
          >
            Continue Learning
          </h2>
        </div>
        <motion.button
          whileTap={{ scale: 0.95 }}
          className="flex items-center gap-0.5 text-[11px] text-[#B11226] font-medium tracking-wide"
        >
          View all
          <ChevronRight className="w-3.5 h-3.5" />
        </motion.button>
      </div>

      {/* Horizontal Scroll Cards */}
      <div className="flex gap-3 overflow-x-auto hide-scrollbar px-4 pb-2">
        {lessons.map((lesson, index) => (
          <LessonCard key={lesson.title} lesson={lesson} index={index} />
        ))}
      </div>
    </motion.section>
  );
}
