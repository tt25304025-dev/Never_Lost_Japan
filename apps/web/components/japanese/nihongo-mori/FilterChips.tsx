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

export default function CreatorFilterChips() {
  const [selected, setSelected] = useState("All");

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="px-4 mb-5"
      id="creator-filter-chips"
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
                shrink-0 px-4 py-[8px] rounded-full text-[11px] font-medium tracking-wide
                transition-all duration-300 border whitespace-nowrap
                ${isActive
                  ? "bg-[#C1121F]/25 border-[#C1121F]/50 text-white shadow-[0_0_14px_rgba(193,18,31,0.3)]"
                  : "bg-[rgba(22,22,22,0.5)] border-[rgba(200,164,93,0.1)] text-white/45 hover:text-white/65 hover:border-[rgba(200,164,93,0.2)]"
                }
              `}
              id={`creator-filter-${filter.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {filter}
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
