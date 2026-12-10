"use client";

import { useState } from "react";
import { motion } from "framer-motion";

const filters = [
  "All Lessons",
  "Grammar",
  "Kanji",
  "Vocabulary",
  "Reading",
  "Listening",
];

export default function LessonFilter() {
  const [selected, setSelected] = useState("All Lessons");

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="px-4 mb-5"
    >
      <div className="flex gap-2.5 overflow-x-auto hide-scrollbar pb-1">
        {filters.map((filter) => {
          const isActive = selected === filter;
          return (
            <motion.button
              key={filter}
              whileTap={{ scale: 0.95 }}
              onClick={() => setSelected(filter)}
              className={`
                shrink-0 px-[14px] py-[7px] rounded-lg text-[12px] font-medium tracking-wide
                transition-all duration-300 border whitespace-nowrap
                ${isActive
                  ? "bg-[#C1121F]/20 border-[#C1121F]/80 text-white shadow-[0_0_12px_rgba(193,18,31,0.4)]"
                  : "bg-transparent border-[#C8A45D]/40 text-white/70 hover:text-white hover:border-[#C8A45D]/80"
                }
              `}
            >
              {filter}
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
