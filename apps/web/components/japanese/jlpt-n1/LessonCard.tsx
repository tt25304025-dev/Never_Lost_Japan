"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { Bookmark } from "lucide-react";

interface LessonData {
  id: string;
  title: string;
  count: number;
  image: string;
  teacher: string;
  progress: number;
}

const COURSE_SLUGS: Record<string, string> = {
  "1": "kanji",
  "2": "vocabulary",
  "3": "grammar",
  "4": "reading",
  "5": "listening",
  "6": "test",
  "7": "finaltest_N1",
};

const lessons: LessonData[] = [
  {
    id: "1",
    title: "おいしいかんじ",
    count: 331,
    image: "/images/japanese/nihongo-mori/jlpt-n1.png",
    teacher: "ゆか先生",
    progress: 0,
  },
  {
    id: "2",
    title: "この一冊で合格する「文字・語彙」",
    count: 160,
    image: "/images/japanese/nihongo-mori/jlpt-n2.png",
    teacher: "ゆか先生",
    progress: 0,
  },
  {
    id: "3",
    title: "この一冊で合格する「文法」",
    count: 214,
    image: "/images/japanese/nihongo-mori/jlpt-n3.png",
    teacher: "ゆか先生",
    progress: 0,
  },
  {
    id: "4",
    title: "この一冊で合格する「読解」",
    count: 206,
    image: "/images/japanese/nihongo-mori/jlpt-n4.png",
    teacher: "ゆか先生",
    progress: 0,
  },
  {
    id: "5",
    title: "この一冊で合格する「聴解」",
    count: 226,
    image: "/images/japanese/nihongo-mori/jlpt-n5.png",
    teacher: "ゆか先生",
    progress: 0,
  },
  {
    id: "6",
    title: "この一冊で合格する「模擬試験」",
    count: 196,
    image: "/images/japanese/nihongo-mori/culture.png",
    teacher: "ゆか先生",
    progress: 0,
  },
  {
    id: "7",
    title: "JLPT N1 FINAL TEST (Livestream)",
    count: 4,
    image: "/images/japanese/nihongo-mori/conversation.png",
    teacher: "ゆか先生",
    progress: 0,
  },
];

function SingleLessonCard({ lesson, index }: { lesson: LessonData; index: number }) {
  return (
    <Link
      href={`/japanese/nihongo-mori/jlpt-n1/${COURSE_SLUGS[lesson.id] ?? lesson.id}`}
      className="block"
    >
      <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.35 + index * 0.07 }}
      className="relative rounded-[24px] overflow-hidden mb-3"
      style={{
        background: "linear-gradient(145deg, rgba(16,16,16,0.8), rgba(11,11,11,0.95))",
        border: "1px solid rgba(200,164,93,0.15)",
        boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
      }}
    >
      <div className="flex p-3 gap-3 relative z-10">
        {/* Left - Thumbnail with Progress Border */}
        <div className="relative w-[100px] shrink-0 flex flex-col items-center">
          <div className="relative w-full h-[85px] rounded-[16px] overflow-hidden border-2 border-[#1B5E20] bg-black">
            <Image
              src={lesson.image}
              alt={lesson.title}
              fill
              className="object-cover"
              sizes="100px"
            />
            {/* Dark overlay at bottom of image */}
            <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-black/80 to-transparent" />
            <div className="absolute bottom-1 w-full text-center">
              <span className="text-[10px] font-bold text-white leading-none">
                {lesson.progress}%
              </span>
            </div>
          </div>
        </div>

        {/* Center - Info */}
        <div className="flex-1 min-w-0 py-1 flex flex-col justify-between">
          <div>
            <h3 className="text-[13px] font-bold text-white leading-[1.4] tracking-wide pr-2">
              {lesson.title}
            </h3>
            
            {/* Teacher Badge */}
            <div className="mt-2 inline-block px-2.5 py-1 rounded-md" style={{ background: "rgba(27,94,32,0.4)" }}>
              <span className="text-[10px] text-[#81C784] font-medium tracking-widest">
                {lesson.teacher}
              </span>
            </div>
          </div>

          {/* Progress Bar Track */}
          <div className="mt-3 flex items-center gap-2">
            <div className="text-[10px] font-bold text-[#C8A45D]">
              {lesson.progress}%
            </div>
            <div className="flex-1 h-[4px] rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${lesson.progress}%` }}
                className="h-full rounded-full bg-[#C8A45D]"
              />
            </div>
          </div>
        </div>

        {/* Right - Count Badge & Bookmark */}
        <div className="flex flex-col items-end justify-between py-1 shrink-0">
          <div className="px-1.5 py-0.5 rounded text-[10px] font-bold text-black" style={{ background: "#C8A45D" }}>
            {lesson.count}回
          </div>
          
          <motion.button
            whileTap={{ scale: 0.9 }}
            className="p-1"
          >
            <Bookmark className="w-5 h-5 text-[#C8A45D]" strokeWidth={1.5} />
          </motion.button>
        </div>
      </div>
      
      {/* Subtle Japanese wave pattern background inside card */}
      <div className="absolute inset-0 z-0 opacity-5"
        style={{
          backgroundImage: "radial-gradient(circle at 2px 2px, rgba(255,255,255,0.15) 1px, transparent 0)",
          backgroundSize: "16px 16px"
        }}
      />
    </motion.div>
    </Link>
  );
}

export default function LessonCard() {
  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.35 }}
      className="px-4 mb-6"
    >
      <div className="space-y-0">
        {lessons.map((lesson, index) => (
          <SingleLessonCard key={lesson.title} lesson={lesson} index={index} />
        ))}
      </div>
    </motion.section>
  );
}
