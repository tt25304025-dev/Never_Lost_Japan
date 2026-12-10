"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { Video, FileText, Star, UserPlus, Plus } from "lucide-react";

type CourseHeroProps = {
  level?: string;
  subtitle?: string;
  thumbnail?: string;
  videoCount?: number;
};

export default function CourseHero({
  level = "N1",
  subtitle = "Advanced Level",
  thumbnail = "/images/japanese/nihongo-mori/jlpt-n1.png",
  videoCount,
}: CourseHeroProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.15 }}
      className="px-4 mb-5"
      id="course-hero-card"
    >
      <div
        className="relative w-full rounded-[24px] overflow-hidden"
        style={{
          background: "linear-gradient(145deg, rgba(16,16,16,0.9), rgba(11,11,11,0.95))",
          border: "1px solid rgba(200,164,93,0.15)",
          boxShadow: "0 0 30px rgba(177,18,38,0.1), 0 8px 40px rgba(0,0,0,0.5)",
        }}
      >
        {/* Background ambient glow/image */}
        <div className="absolute inset-0 z-0 opacity-40">
          <Image
            src="/images/japanese/hero-bg.png"
            alt="Hero Background"
            fill
            className="object-cover"
            quality={60}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
          <div
            className="absolute inset-0"
            style={{
              background: "radial-gradient(ellipse at 70% 30%, rgba(193,18,31,0.4), transparent 70%)",
            }}
          />
        </div>

        <div className="flex items-start p-4 gap-4 relative z-10">
          {/* Left - JLPT N1 Thumbnail */}
          <div className="relative w-[110px] h-[110px] shrink-0 rounded-xl overflow-hidden border-2 border-white/90 bg-white">
            <Image
              src={thumbnail}
              alt={`JLPT ${level} Thumbnail`}
              fill
              className="object-cover"
              sizes="110px"
              quality={90}
            />
          </div>

          {/* Right - Title, Description, Stats, Buttons */}
          <div className="flex-1 min-w-0">
            {/* Title */}
            <h2 className="text-[14px] font-bold text-white tracking-wide mb-1 leading-tight">
              JLPT {level} – {subtitle}
            </h2>
            
            {/* Description */}
            <p className="text-[10px] text-white/60 leading-[1.5] font-light mb-3">
              Complete JLPT {level} lessons including grammar, kanji, vocabulary, reading and listening.
            </p>

            {/* Stats Row */}
            <div className="flex items-center gap-4 mb-3">
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <Video className="w-3.5 h-3.5 text-[#C8A45D]" strokeWidth={2} />
                  <span className="text-[13px] font-bold text-white">{videoCount ?? 68}</span>
                </div>
                <span className="text-[9px] text-[#C8A45D] font-medium mt-0.5">Videos</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-[#C8A45D]" strokeWidth={2} />
                  <span className="text-[13px] font-bold text-white">8</span>
                </div>
                <span className="text-[9px] text-[#C8A45D] font-medium mt-0.5">PDFs</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-[#C8A45D] fill-[#C8A45D]" strokeWidth={0} />
                  <span className="text-[13px] font-bold text-white">4.8</span>
                </div>
                <span className="text-[9px] text-[#C8A45D] font-medium mt-0.5">Rating</span>
              </div>
            </div>
            
            {/* Action Buttons */}
            <div className="flex gap-2">
              <motion.button
                whileTap={{ scale: 0.95 }}
                className="flex-1 flex items-center justify-center gap-1.5 py-[6px] rounded-full text-[10px] font-medium text-[#C1121F]"
                style={{
                  background: "transparent",
                  border: "1px solid #C1121F",
                }}
              >
                <Image src="/images/japanese/nihongo-mori/hero.png" width={12} height={12} alt="logo" className="rounded-full" />
                Follow
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.95 }}
                className="flex-1 flex items-center justify-center gap-1.5 py-[6px] rounded-full text-[10px] font-medium text-[#C8A45D]"
                style={{
                  background: "transparent",
                  border: "1px solid #C8A45D",
                }}
              >
                <Plus className="w-3 h-3 text-[#C8A45D]" strokeWidth={2} />
                Add PDF
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
