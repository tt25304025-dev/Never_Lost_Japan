"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { BookOpen, Users, Monitor, MessageCircle } from "lucide-react";

const chips = [
  { label: "JLPT", icon: BookOpen },
  { label: "SSW", icon: Users },
  { label: "IT EXAMS", icon: Monitor },
  { label: "DAILY JAPANESE", icon: MessageCircle },
];

export default function JapaneseHero() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.15 }}
      className="px-4 mb-5"
      id="japanese-hero"
    >
      <div className="relative w-full rounded-2xl overflow-hidden border border-[rgba(200,164,93,0.12)]"
        style={{
          boxShadow: "0 0 30px rgba(177,18,38,0.08), 0 8px 40px rgba(0,0,0,0.6)",
        }}
      >
        {/* Background Image */}
        <div className="relative w-full h-[220px]">
          <Image
            src="/images/japanese/hero-bg.png"
            alt="Choose Your Japanese Teacher - Mount Fuji and Torii Gate"
            fill
            className="object-cover"
            priority
            quality={90}
            sizes="(max-width: 430px) 100vw, 430px"
          />

          {/* Dark gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-r from-[rgba(5,5,5,0.7)] via-[rgba(5,5,5,0.4)] to-[rgba(5,5,5,0.2)]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[rgba(5,5,5,0.95)] via-[rgba(5,5,5,0.3)] to-transparent" />

          {/* Top-right decorative icon */}
          <div className="absolute top-3 right-3 w-7 h-7 flex items-center justify-center opacity-40">
            <span className="text-[#C8A45D] text-[16px]">⚙</span>
          </div>

          {/* Content */}
          <div className="absolute inset-0 flex flex-col justify-end p-5">
            <motion.h2
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="text-[22px] font-bold leading-[1.2] tracking-wide mb-1"
              style={{ fontFamily: "'Cinzel', serif" }}
            >
              <span className="text-white">CHOOSE YOUR</span>
              <br />
              <span className="text-[#B11226]">JAPANESE</span>{" "}
              <span className="text-white">TEACHER</span>
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="text-[11px] text-white/55 leading-[1.6] font-light tracking-wide mb-4"
            >
              JLPT lessons, SSW Japanese,
              <br />
              daily Japanese and exam preparation.
            </motion.p>

            {/* Category Chips */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="flex flex-wrap gap-2"
            >
              {chips.map((chip) => {
                const Icon = chip.icon;
                return (
                  <motion.button
                    key={chip.label}
                    whileTap={{ scale: 0.95 }}
                    whileHover={{ scale: 1.02 }}
                    className="flex items-center gap-1.5 px-3.5 py-[7px] rounded-full text-[10px] font-semibold tracking-[0.08em] text-white/80 uppercase transition-all duration-300"
                    style={{
                      background: "rgba(22,22,22,0.5)",
                      backdropFilter: "blur(12px)",
                      WebkitBackdropFilter: "blur(12px)",
                      border: "1px solid rgba(200,164,93,0.2)",
                    }}
                  >
                    <Icon className="w-3 h-3 text-[#C8A45D]/70" strokeWidth={2} />
                    {chip.label}
                  </motion.button>
                );
              })}
            </motion.div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
