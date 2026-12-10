"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { Play, Video, FileText, Star, ChevronRight, MoreVertical, BadgeCheck } from "lucide-react";

interface TeacherData {
  name: string;
  slug: string;
  subtitle: string;
  image: string;
  videoCount: number;
  pdfCount: number;
  rating: number;
  tags: string[];
  progress: number;
}

const teachers: TeacherData[] = [
  {
    name: "Nihongo Mori",
    slug: "nihongo-mori",
    subtitle: "JLPT N5–N1 Japanese lessons",
    image: "/images/japanese/teacher-nihongo-mori.png",
    videoCount: 320,
    pdfCount: 45,
    rating: 4.8,
    tags: ["JLPT", "Grammar", "Kanji", "Listening"],
    progress: 35,
  },
  {
    name: "Imehsa Sensei",
    slug: "imehsa-sensei",
    subtitle: "Sinhala-friendly Japanese lessons",
    image: "/images/japanese/teacher-imehsa-sensei.png",
    videoCount: 96,
    pdfCount: 18,
    rating: 4.9,
    tags: ["N5", "Speaking", "Grammar", "Daily Japan"],
    progress: 28,
  },
  {
    name: "DP Education Japanese",
    slug: "dp-education",
    subtitle: "Free structured Japanese learning path",
    image: "/images/japanese/teacher-dp-education.png",
    videoCount: 150,
    pdfCount: 30,
    rating: 4.7,
    tags: ["Beginner", "Vocabulary", "JLPT", "Grammar"],
    progress: 42,
  },
  {
    name: "Sama Sensei",
    slug: "sama-sensei",
    subtitle: "Simple lessons for absolute beginners",
    image: "/images/japanese/teacher-sama-sensei.png",
    videoCount: 128,
    pdfCount: 52,
    rating: 4.8,
    tags: ["N5", "Vocabulary", "Kanji", "Listening"],
    progress: 20,
  },
];

function ProgressCircle({ progress }: { progress: number }) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative flex flex-col items-center">
      <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
        {/* Background circle */}
        <circle
          cx="32"
          cy="32"
          r={radius}
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="3"
          fill="none"
        />
        {/* Progress arc */}
        <circle
          cx="32"
          cy="32"
          r={radius}
          stroke="#B11226"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{
            filter: "drop-shadow(0 0 4px rgba(177,18,38,0.5))",
          }}
        />
      </svg>
      {/* Center text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[14px] font-bold text-white leading-none">{progress}%</span>
      </div>
      <span className="text-[9px] text-white/40 mt-0.5 tracking-wide">In Progress</span>
    </div>
  );
}

function SingleTeacherCard({ teacher, index }: { teacher: TeacherData; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.4 + index * 0.1 }}
      className="relative rounded-xl overflow-hidden border border-[rgba(200,164,93,0.08)] mb-3"
      style={{
        background: "linear-gradient(145deg, rgba(22,22,22,0.6), rgba(11,11,11,0.8))",
        boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
      }}
      id={`teacher-card-${index}`}
    >
      <div className="flex p-3 gap-3">
        {/* Left - Teacher Image with Play button */}
        <div className="relative w-[130px] h-[130px] shrink-0 rounded-lg overflow-hidden">
          <Image
            src={teacher.image}
            alt={teacher.name}
            fill
            className="object-cover"
            sizes="130px"
            quality={85}
          />
          {/* Dark overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          {/* Play button */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            className="absolute bottom-2 left-2 w-8 h-8 rounded-full flex items-center justify-center"
            style={{
              background: "rgba(177,18,38,0.85)",
              boxShadow: "0 0 12px rgba(177,18,38,0.4)",
            }}
          >
            <Play className="w-3.5 h-3.5 text-white fill-white ml-0.5" />
          </motion.button>
        </div>

        {/* Center & Right - Info */}
        <div className="flex-1 flex flex-col justify-between min-w-0 py-0.5">
          {/* Top Row: Name + More */}
          <div>
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0 pr-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-[14px] font-semibold text-white truncate leading-tight">
                    {teacher.name}
                  </h3>
                  <BadgeCheck className="w-[15px] h-[15px] text-[#C8A45D] shrink-0" strokeWidth={2} />
                </div>
                <p className="text-[10.5px] text-[#C8A45D]/70 mt-0.5 font-light tracking-wide truncate">
                  {teacher.subtitle}
                </p>
              </div>

              {/* Progress Circle + More */}
              <div className="flex items-start gap-0.5">
                <ProgressCircle progress={teacher.progress} />
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  className="w-5 h-5 flex items-center justify-center -mr-0.5 mt-0.5"
                >
                  <MoreVertical className="w-3.5 h-3.5 text-white/25" />
                </motion.button>
              </div>
            </div>

            {/* Stats row */}
            <div className="flex items-center gap-3 mt-2.5">
              <div className="flex items-center gap-1">
                <Video className="w-3 h-3 text-white/30" strokeWidth={2} />
                <span className="text-[10px] text-white/50 font-medium">
                  {teacher.videoCount} Videos
                </span>
              </div>
              <div className="flex items-center gap-1">
                <FileText className="w-3 h-3 text-white/30" strokeWidth={2} />
                <span className="text-[10px] text-white/50 font-medium">
                  {teacher.pdfCount} PDFs
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Star className="w-3 h-3 text-[#C8A45D] fill-[#C8A45D]" strokeWidth={0} />
                <span className="text-[10px] text-[#C8A45D]/80 font-medium">
                  {teacher.rating}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Row: Tags + Button */}
          <div className="flex items-end justify-between mt-2">
            {/* Tags */}
            <div className="flex flex-wrap gap-1.5">
              {teacher.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-[3px] rounded text-[9px] font-medium text-white/50 tracking-wider uppercase"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>

            {/* View Lessons Button */}
            <Link href={`/japanese/${teacher.slug}`}>
              <motion.div
                whileTap={{ scale: 0.95 }}
                whileHover={{ scale: 1.02 }}
                className="shrink-0 flex items-center gap-1 px-3 py-[6px] rounded-lg text-[10px] font-semibold text-white tracking-wider ml-2 cursor-pointer"
                style={{
                  background: "linear-gradient(135deg, #B11226, #8B0A1A)",
                  boxShadow: "0 0 12px rgba(177,18,38,0.3), 0 2px 8px rgba(0,0,0,0.3)",
                }}
              >
                View Lessons
                <ChevronRight className="w-3 h-3" />
              </motion.div>
            </Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function TeacherCard() {
  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.35 }}
      className="px-4 mb-6"
      id="popular-teachers-section"
    >
      {/* Section Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-[16px]">🔥</span>
          <h2
            className="text-[14px] font-bold tracking-[0.1em] text-white uppercase"
            style={{ fontFamily: "'Cinzel', serif" }}
          >
            Popular Japanese Teachers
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

      {/* Teacher Cards */}
      <div className="space-y-0">
        {teachers.map((teacher, index) => (
          <SingleTeacherCard key={teacher.name} teacher={teacher} index={index} />
        ))}
      </div>
    </motion.section>
  );
}
