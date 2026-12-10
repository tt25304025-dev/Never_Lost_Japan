"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { Bookmark, ChevronUp } from "lucide-react";

export default function CourseHeroCard() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.15 }}
      className="px-4 mb-4"
    >
      <div
        className="relative w-full rounded-[28px] overflow-hidden"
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
              background: "radial-gradient(ellipse at 80% 40%, rgba(193,18,31,0.5), transparent 70%)",
            }}
          />
        </div>

        <div className="flex items-center p-4 gap-4 relative z-10">
          {/* Left - Thumbnail with Progress Border */}
          <div className="relative w-[110px] shrink-0 flex flex-col items-center">
            <div className="relative w-full h-[100px] rounded-[16px] overflow-hidden border-2 border-[#1B5E20] bg-black"
                 style={{ boxShadow: "0 0 15px rgba(27,94,32,0.4)" }}>
              <Image
                src="/images/japanese/nihongo-mori/jlpt-n1.png"
                alt="Thumbnail"
                fill
                className="object-cover"
                sizes="110px"
              />
              {/* Dark overlay at bottom of image */}
              <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-black/90 to-transparent" />
              <div className="absolute bottom-1 w-full text-center">
                <span className="text-[10px] font-bold text-[#EF5350] leading-none tracking-wider drop-shadow-md">
                  0%
                </span>
              </div>
            </div>
          </div>

          {/* Center - Info */}
          <div className="flex-1 min-w-0 flex flex-col justify-center h-[100px]">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-[15px] font-bold text-white tracking-wide leading-tight mb-2">
                  おいしいかんじ
                </h2>
                {/* Teacher Badge */}
                <div className="inline-block px-2.5 py-1 rounded-md" style={{ background: "rgba(27,94,32,0.2)", border: "1px solid rgba(27,94,32,0.5)" }}>
                  <span className="text-[10px] text-[#81C784] font-medium tracking-widest">
                    ゆか先生
                  </span>
                </div>
              </div>

              {/* Right - Count Badge & Bookmark */}
              <div className="flex flex-col items-end gap-5">
                <div className="flex items-center gap-2">
                  <div className="px-1.5 py-0.5 rounded text-[10px] font-bold text-black" style={{ background: "#C8A45D" }}>
                    331回
                  </div>
                  <Bookmark className="w-[18px] h-[18px] text-[#C8A45D]" strokeWidth={1.5} />
                </div>
                
                <ChevronUp className="w-5 h-5 text-[#C1121F]" strokeWidth={2.5} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
