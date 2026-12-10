"use client";

import { motion } from "framer-motion";
import { Search, SlidersHorizontal } from "lucide-react";

export default function SearchBar() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="px-4 mb-4"
      id="japanese-search"
    >
      <div className="relative flex items-center w-full h-[52px] rounded-[32px] bg-[rgba(22,22,22,0.6)] border border-[rgba(255,255,255,0.06)] overflow-hidden"
        style={{
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
        }}
      >
        {/* Search Icon */}
        <div className="pl-5 pr-3 flex items-center">
          <Search className="w-[18px] h-[18px] text-[#C8A45D]/60" strokeWidth={2} />
        </div>

        {/* Input */}
        <input
          type="text"
          placeholder="Search teachers, lessons, JLPT N5, grammar..."
          className="flex-1 bg-transparent text-[13px] text-white/80 placeholder:text-white/25 outline-none font-light tracking-wide"
        />

        {/* Filter Button */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          className="pr-4 pl-3 flex items-center"
          aria-label="Filter"
          id="japanese-search-filter"
        >
          <SlidersHorizontal className="w-[18px] h-[18px] text-white/30" strokeWidth={1.8} />
        </motion.button>
      </div>
    </motion.div>
  );
}
