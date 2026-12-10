"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { Video, FileText, Star, UserPlus, FileDown } from "lucide-react";

export default function CreatorHeroCard() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.15 }}
      className="px-4 mb-5"
      id="creator-hero-card"
    >
      <div
        className="relative w-full rounded-2xl overflow-hidden"
        style={{
          background: "linear-gradient(145deg, rgba(16,16,16,0.9), rgba(11,11,11,0.95))",
          border: "1px solid rgba(200,164,93,0.15)",
          boxShadow: "0 0 30px rgba(177,18,38,0.06), 0 8px 40px rgba(0,0,0,0.5)",
        }}
      >
        {/* Sakura/ambient glow behind logo */}
        <div
          className="absolute top-0 left-0 w-[200px] h-full opacity-30 pointer-events-none"
          style={{
            background: "radial-gradient(ellipse at 30% 50%, rgba(177,18,38,0.3), transparent 70%)",
          }}
        />

        <div className="flex items-start p-4 gap-3 relative">
          {/* Left - Nihongo Mori Logo/Image */}
          <div className="relative w-[120px] h-[120px] shrink-0 rounded-xl overflow-hidden border border-[rgba(200,164,93,0.12)]">
            <Image
              src="/images/japanese/nihongo-mori/hero.png"
              alt="Nihongo Mori"
              fill
              className="object-cover"
              sizes="120px"
              quality={90}
            />
            {/* Subtle sakura overlay glow */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: "radial-gradient(ellipse at 50% 30%, rgba(200,164,93,0.08), transparent 70%)",
              }}
            />
          </div>

          {/* Right - Stats + Description + Buttons */}
          <div className="flex-1 min-w-0">
            {/* Stats Row */}
            <div className="flex items-center gap-4 mb-3">
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <Video className="w-3 h-3 text-[#C1121F]" strokeWidth={2} />
                  <span className="text-[14px] font-bold text-white">320</span>
                </div>
                <span className="text-[9px] text-white/35 font-medium mt-0.5">Videos</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <FileText className="w-3 h-3 text-white/40" strokeWidth={2} />
                  <span className="text-[14px] font-bold text-white">45</span>
                </div>
                <span className="text-[9px] text-white/35 font-medium mt-0.5">PDFs</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <Star className="w-3 h-3 text-[#C8A45D] fill-[#C8A45D]" strokeWidth={0} />
                  <span className="text-[14px] font-bold text-white">4.8</span>
                </div>
                <span className="text-[9px] text-white/35 font-medium mt-0.5">Rating</span>
              </div>
            </div>

            {/* Description */}
            <p className="text-[10.5px] text-white/45 leading-[1.6] font-light tracking-wide mb-3">
              Learn Japanese from basic to advanced with simple and clear explanations.
            </p>

            {/* Action Buttons */}
            <div className="flex gap-2">
              <motion.button
                whileTap={{ scale: 0.95 }}
                className="flex items-center gap-1.5 px-4 py-[7px] rounded-lg text-[10px] font-semibold tracking-wider text-white"
                style={{
                  background: "linear-gradient(135deg, rgba(200,164,93,0.15), rgba(200,164,93,0.05))",
                  border: "1px solid rgba(200,164,93,0.3)",
                }}
                id="creator-follow-btn"
              >
                <UserPlus className="w-3 h-3 text-[#C8A45D]" strokeWidth={2} />
                Follow
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.95 }}
                className="flex items-center gap-1.5 px-4 py-[7px] rounded-lg text-[10px] font-semibold tracking-wider text-white/70"
                style={{
                  background: "rgba(22,22,22,0.5)",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
                id="creator-pdfs-btn"
              >
                <FileDown className="w-3 h-3 text-white/40" strokeWidth={2} />
                PDFs
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
