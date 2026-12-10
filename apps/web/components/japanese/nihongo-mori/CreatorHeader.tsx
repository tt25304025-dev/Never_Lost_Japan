"use client";

import { motion } from "framer-motion";
import { ChevronLeft, BadgeCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function CreatorHeader() {
  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="fixed top-0 left-0 right-0 z-50 safe-area-top"
      style={{
        background: "rgba(5,5,5,0.8)",
        backdropFilter: "blur(30px)",
        WebkitBackdropFilter: "blur(30px)",
      }}
      id="creator-header"
    >
      <div className="h-[env(safe-area-inset-top,0px)]" />

      <div className="flex items-center justify-between px-4 py-3">
        {/* Left - Back Button */}
        <Link href="/japanese">
          <motion.div
            whileTap={{ scale: 0.9 }}
            className="w-10 h-10 flex items-center justify-center rounded-xl border border-[rgba(255,255,255,0.06)]"
            style={{ background: "rgba(22,22,22,0.5)" }}
          >
            <ChevronLeft className="w-5 h-5 text-white/80" strokeWidth={2} />
          </motion.div>
        </Link>

        {/* Center - Title */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-1.5">
            <h1
              className="text-[17px] font-bold tracking-[0.12em] leading-tight"
              style={{ fontFamily: "'Cinzel', serif" }}
            >
              <span className="text-white">NIHONGO</span>{" "}
              <span className="text-[#C1121F]" style={{ fontFamily: "'Cinzel Decorative', serif" }}>
                MORI
              </span>
            </h1>
            <BadgeCheck className="w-[16px] h-[16px] text-[#C8A45D]" strokeWidth={2} />
          </div>
          <span className="text-[9px] text-white/35 tracking-[0.1em] font-light mt-0.5">
            Japanese Lessons
          </span>
        </div>

        {/* Right - Nihongo Mori Logo */}
        <motion.div
          whileTap={{ scale: 0.95 }}
          className="relative w-10 h-10 rounded-full overflow-hidden border-2 border-[rgba(200,164,93,0.35)]"
          style={{ boxShadow: "0 0 12px rgba(200,164,93,0.12)" }}
        >
          <Image
            src="/images/japanese/teacher-nihongo-mori.png"
            alt="Nihongo Mori"
            fill
            className="object-cover"
            sizes="40px"
          />
        </motion.div>
      </div>

      {/* Gold border bottom */}
      <div className="h-[1px] bg-gradient-to-r from-transparent via-[rgba(200,164,93,0.25)] to-transparent" />
    </motion.header>
  );
}
