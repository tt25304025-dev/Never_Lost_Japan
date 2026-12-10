"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { Video, FileText, ChevronRight, BookOpen } from "lucide-react";

interface CourseData {
  title: string;
  subtitle: string;
  image: string;
  videoCount: number;
  pdfCount: number;
  tags: string[];
}

const courses: CourseData[] = [
  {
    title: "JLPT N1",
    subtitle: "Advanced Level",
    image: "/images/japanese/nihongo-mori/jlpt-n1.png",
    videoCount: 68,
    pdfCount: 8,
    tags: ["Advanced", "Grammar"],
  },
  {
    title: "JLPT N2",
    subtitle: "Upper Intermediate Level",
    image: "/images/japanese/nihongo-mori/jlpt-n2.png",
    videoCount: 68,
    pdfCount: 8,
    tags: ["Grammar", "Kanji"],
  },
  {
    title: "JLPT N3",
    subtitle: "Intermediate Level",
    image: "/images/japanese/nihongo-mori/jlpt-n3.png",
    videoCount: 62,
    pdfCount: 8,
    tags: ["Grammar", "Kanji"],
  },
  {
    title: "JLPT N4",
    subtitle: "Basic Level",
    image: "/images/japanese/nihongo-mori/jlpt-n4.png",
    videoCount: 60,
    pdfCount: 8,
    tags: ["Basic", "Vocabulary"],
  },
  {
    title: "JLPT N5",
    subtitle: "Beginner Level",
    image: "/images/japanese/nihongo-mori/jlpt-n5.png",
    videoCount: 64,
    pdfCount: 8,
    tags: ["Beginner", "Hiragana"],
  },
  {
    title: "日本語会話",
    subtitle: "Japanese Conversation",
    image: "/images/japanese/nihongo-mori/conversation.png",
    videoCount: 48,
    pdfCount: 6,
    tags: ["Speaking", "Daily"],
  },
  {
    title: "日本文化",
    subtitle: "Japanese Culture",
    image: "/images/japanese/nihongo-mori/culture.png",
    videoCount: 36,
    pdfCount: 5,
    tags: ["Culture", "Knowledge"],
  },
];

const JLPT_LINKS: Record<string, string> = {
  "JLPT N1": "/japanese/nihongo-mori/jlpt-n1",
  "JLPT N2": "/japanese/nihongo-mori/jlpt-n2",
  "JLPT N3": "/japanese/nihongo-mori/jlpt-n3",
};

function SingleCourseCard({ course, index }: { course: CourseData; index: number }) {
  const href = JLPT_LINKS[course.title];
  const inner = (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.35 + index * 0.07 }}
      className="relative rounded-xl overflow-hidden mb-3"
      style={{
        background: "linear-gradient(145deg, rgba(16,16,16,0.7), rgba(11,11,11,0.9))",
        border: "1px solid rgba(200,164,93,0.08)",
        boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
      }}
      id={`course-card-${index}`}
    >
      <div className="flex items-center p-3 gap-3">
        {/* Left - Course Thumbnail */}
        <div className="relative w-[105px] h-[105px] shrink-0 rounded-lg overflow-hidden border border-[rgba(200,164,93,0.08)]">
          <Image
            src={course.image}
            alt={course.title}
            fill
            className="object-cover"
            sizes="105px"
            quality={85}
          />
          {/* Subtle bottom gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
        </div>

        {/* Center - Course Info */}
        <div className="flex-1 min-w-0 py-0.5">
          <h3 className="text-[15px] font-bold text-white leading-tight tracking-wide"
            style={{ fontFamily: course.title.match(/[^\x00-\x7F]/) ? "'Inter', sans-serif" : "'Cinzel', serif" }}
          >
            {course.title}
          </h3>
          <p className="text-[10.5px] text-[#C8A45D]/60 mt-0.5 font-light tracking-wide">
            {course.subtitle}
          </p>

          {/* Stats */}
          <div className="flex items-center gap-3 mt-2.5">
            <div className="flex items-center gap-1">
              <Video className="w-3 h-3 text-white/25" strokeWidth={2} />
              <span className="text-[10px] text-white/45 font-medium">
                {course.videoCount} Videos
              </span>
            </div>
            <div className="flex items-center gap-1">
              <FileText className="w-3 h-3 text-white/25" strokeWidth={2} />
              <span className="text-[10px] text-white/45 font-medium">
                {course.pdfCount} PDFs
              </span>
            </div>
          </div>

          {/* Tags */}
          <div className="flex gap-1.5 mt-2.5">
            {course.tags.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-[3px] rounded text-[9px] font-medium tracking-wider"
                style={{
                  background: "rgba(193,18,31,0.12)",
                  border: "1px solid rgba(193,18,31,0.2)",
                  color: "rgba(193,18,31,0.85)",
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Right - Arrow Button */}
        <motion.div
          whileTap={{ scale: 0.9 }}
          whileHover={{ scale: 1.05 }}
          className="shrink-0 w-[44px] h-[44px] rounded-full flex items-center justify-center self-center"
          style={{
            background: "linear-gradient(135deg, rgba(200,164,93,0.12), rgba(200,164,93,0.04))",
            border: "1.5px solid rgba(200,164,93,0.3)",
            boxShadow: "0 0 12px rgba(200,164,93,0.08)",
          }}
        >
          <ChevronRight className="w-5 h-5 text-[#C8A45D]" strokeWidth={2} />
        </motion.div>
      </div>
    </motion.div>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {inner}
      </Link>
    );
  }

  return inner;
}

export default function CourseCard() {
  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="px-4 mb-6"
      id="jlpt-courses-section"
    >
      {/* Section Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-white/50" strokeWidth={2} />
          <h2
            className="text-[13px] font-bold tracking-[0.1em] text-white uppercase"
            style={{ fontFamily: "'Cinzel', serif" }}
          >
            JLPT Courses
          </h2>
        </div>
        <motion.button
          whileTap={{ scale: 0.95 }}
          className="flex items-center gap-0.5 text-[10px] text-[#C8A45D]/70 font-medium tracking-wide"
        >
          About Nihongo Mori
          <ChevronRight className="w-3.5 h-3.5" />
        </motion.button>
      </div>

      {/* Course Cards */}
      <div className="space-y-0">
        {courses.map((course, index) => (
          <SingleCourseCard key={course.title} course={course} index={index} />
        ))}
      </div>
    </motion.section>
  );
}
