"use client";

import { useState } from "react";
import { motion } from "framer-motion";

const filters = [
  "All",
  "JLPT N5",
  "JLPT N4",
  "JLPT N3",
  "JLPT N2",
  "SSW",
  "IT Passport",
  "BJT",
  "EJU",
];

export default function FilterChips() {
  const [selected, setSelected] = useState("All");

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.35 }}
      className="px-4 mb-5"
      id="japanese-filter-chips"
    >
      <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
        {filters.map((filter) => {
          const isActive = selected === filter;
          return (
            <motion.button
              key={filter}
              whileTap={{ scale: 0.95 }}
              onClick={() => setSelected(filter)}
              className={`
                shrink-0 px-4 py-[9px] rounded-full text-[12px] font-medium tracking-wide
                transition-all duration-300 border whitespace-nowrap
                ${isActive
                  ? "bg-[#B11226]/20 border-[#B11226]/50 text-white shadow-[0_0_15px_rgba(177,18,38,0.3)]"
                  : "bg-[rgba(22,22,22,0.5)] border-[rgba(255,255,255,0.06)] text-white/50 hover:text-white/70 hover:border-[rgba(255,255,255,0.1)]"
                }
              `}
              id={`filter-${filter.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {filter}
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
