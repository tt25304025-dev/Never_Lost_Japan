"use client";

import { motion } from "framer-motion";
import { Search, SlidersHorizontal } from "lucide-react";

export default function CreatorSearchBar() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.25 }}
      className="px-4 mb-4"
      id="creator-search"
    >
      <div
        className="relative flex items-center w-full h-[48px] rounded-[28px] overflow-hidden"
        style={{
          background: "rgba(22,22,22,0.6)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          border: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        {/* Search Icon */}
        <div className="pl-4 pr-3 flex items-center">
          <Search className="w-[16px] h-[16px] text-[#C8A45D]/50" strokeWidth={2} />
        </div>

        {/* Input */}
        <input
          type="text"
          placeholder="Search lessons, videos, PDFs..."
          className="flex-1 bg-transparent text-[12px] text-white/80 placeholder:text-white/25 outline-none font-light tracking-wide"
        />

        {/* Filter Button */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          className="pr-4 pl-3 flex items-center"
          aria-label="Filter"
          id="creator-search-filter"
        >
          <SlidersHorizontal className="w-[16px] h-[16px] text-white/30" strokeWidth={1.8} />
        </motion.button>
      </div>
    </motion.div>
  );
}
