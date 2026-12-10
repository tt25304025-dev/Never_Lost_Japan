"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { Play, Lock, Clock } from "lucide-react";

interface LessonProps {
  index: number;
  numberStr: string;
  title: string;
  duration: string;
  isLocked: boolean;
  image: string;
}

export default function LessonVideoCard({
  lesson,
  href,
}: {
  lesson: LessonProps;
  href?: string;
}) {
  const { numberStr, title, duration, isLocked, image } = lesson;

  const card = (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: lesson.index * 0.05 }}
      className="relative rounded-[24px] overflow-hidden mb-3 p-2.5"
      style={{
        background: isLocked
          ? "rgba(16,16,16,0.6)"
          : "linear-gradient(145deg, rgba(22,22,22,0.8), rgba(11,11,11,0.9))",
        border: isLocked
          ? "1px solid rgba(255,255,255,0.05)"
          : "1px solid rgba(200,164,93,0.2)",
      }}
    >
      {/* Subtle Japanese wave pattern for unlocked cards */}
      {!isLocked && (
        <div
          className="absolute inset-0 z-0 opacity-5"
          style={{
            backgroundImage:
              "radial-gradient(circle at 2px 2px, rgba(200,164,93,0.3) 1px, transparent 0)",
            backgroundSize: "16px 16px",
          }}
        />
      )}

      <div className="flex gap-3 relative z-10 items-center">
        {/* Left - Thumbnail */}
        <div className="relative w-[110px] h-[65px] shrink-0 rounded-lg overflow-hidden border border-white/10 bg-black">
          <Image
            src={image}
            alt={title}
            fill
            className={`object-cover ${isLocked ? "opacity-40 grayscale-[50%]" : "opacity-90"}`}
            sizes="110px"
          />
          {isLocked && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-lg">
                <Lock className="w-4 h-4 text-black" strokeWidth={2.5} />
              </div>
            </div>
          )}
        </div>

        {/* Center - Info */}
        <div className="flex-1 min-w-0">
          {!isLocked ? (
            <>
              <h3 className="text-[12px] font-bold text-white leading-snug mb-1 truncate">
                {numberStr} 「{title}」
              </h3>
              <div className="flex items-center gap-1 mt-1.5">
                <Clock className="w-3 h-3 text-[#C1121F]" strokeWidth={2} />
                <span className="text-[10px] text-white/60 font-medium tracking-wide">
                  {duration}
                </span>
              </div>
            </>
          ) : (
            <>
              <p className="text-[10.5px] text-white/70 leading-[1.4] font-medium pr-2 mb-1.5">
                コースのロックを解除するために購読する。
              </p>
              <div className="flex items-center gap-1">
                <Lock className="w-3 h-3 text-[#C8A45D]" strokeWidth={2} />
                <span className="text-[10px] text-[#C8A45D]/80 font-medium tracking-wide">
                  未定義
                </span>
              </div>
            </>
          )}
        </div>

        {/* Right - Play Button */}
        <div className="shrink-0 pl-1 pr-2">
          {isLocked ? (
            <div className="w-8 h-8 rounded-full border border-[#C8A45D]/40 flex items-center justify-center">
              <Play className="w-3.5 h-3.5 text-[#C8A45D]/50 ml-0.5" strokeWidth={2} />
            </div>
          ) : (
            <div
              className="w-[34px] h-[34px] rounded-full flex items-center justify-center shadow-[0_0_12px_rgba(193,18,31,0.4)]"
              style={{
                background: "linear-gradient(135deg, #B11226, #8B0A1A)",
                border: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <Play className="w-4 h-4 text-white fill-white ml-0.5" strokeWidth={1} />
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );

  if (href && !isLocked) {
    return (
      <Link href={href} className="block">
        {card}
      </Link>
    );
  }

  return card;
}
