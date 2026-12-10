"use client";

import { motion } from "framer-motion";
import { Search, SlidersHorizontal } from "lucide-react";

export default function SearchBar() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="px-4 pt-2 pb-3"
    >
      <div className="relative group">
        {/* Search Container */}
        <div className="flex items-center gap-3 px-4 py-3 rounded-[30px] glass-card transition-all duration-300 group-focus-within:border-[rgba(193,18,31,0.3)] group-focus-within:shadow-[0_0_20px_rgba(193,18,31,0.15)]">
          {/* Search Icon */}
          <Search
            className="w-5 h-5 text-[#C1121F] flex-shrink-0 opacity-80"
            strokeWidth={2}
          />

          {/* Input */}
          <input
            type="text"
            placeholder="Search videos, PDFs, people, topics..."
            className="flex-1 bg-transparent text-[14px] text-white/90 placeholder:text-white/30 outline-none font-light tracking-wide"
            id="search-input"
          />

          {/* Filter Icon */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            className="w-8 h-8 flex items-center justify-center rounded-lg"
            aria-label="Search filters"
            id="search-filter-btn"
          >
            <SlidersHorizontal
              className="w-[18px] h-[18px] text-white/40"
              strokeWidth={1.8}
            />
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
