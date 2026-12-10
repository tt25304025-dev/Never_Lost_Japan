"use client";

import { motion } from "framer-motion";
import { Search, SlidersHorizontal } from "lucide-react";

export default function SearchBar() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.25 }}
      className="px-4 mb-4"
    >
      <div
        className="relative flex items-center w-full h-[46px] rounded-[24px] overflow-hidden"
        style={{
          background: "rgba(16,16,16,0.6)",
          border: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        {/* Search Icon */}
        <div className="pl-4 pr-3 flex items-center">
          <Search className="w-[16px] h-[16px] text-[#C8A45D]" strokeWidth={2} />
        </div>

        {/* Input */}
        <input
          type="text"
          placeholder="Search in JLPT N1..."
          className="flex-1 bg-transparent text-[13px] text-white/80 placeholder:text-white/40 outline-none font-light"
        />

        {/* Filter Button */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          className="pr-4 pl-3 flex items-center"
          aria-label="Filter"
        >
          <SlidersHorizontal className="w-[16px] h-[16px] text-[#C1121F]" strokeWidth={2} />
        </motion.button>
      </div>
    </motion.div>
  );
}
