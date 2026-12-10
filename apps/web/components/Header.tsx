"use client";

import { motion } from "framer-motion";
import { Menu, Bell } from "lucide-react";
import Image from "next/image";

export default function Header() {
  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="fixed top-0 left-0 right-0 z-50 glass-strong safe-area-top"
    >
      {/* Status bar spacer for mobile */}
      <div className="h-[env(safe-area-inset-top,0px)]" />

      <div className="flex items-center justify-between px-4 py-3">
        {/* Left - Hamburger Menu */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          className="w-10 h-10 flex items-center justify-center rounded-xl"
          aria-label="Open menu"
          id="header-menu-btn"
        >
          <Menu className="w-6 h-6 text-white/90" strokeWidth={1.8} />
        </motion.button>

        {/* Center - Logo + Brand */}
        <div className="flex items-center gap-2.5">
          <div className="relative w-11 h-11 rounded-full overflow-hidden border border-[rgba(200,164,93,0.3)]">
            <Image
              src="/images/logo.png"
              alt="NeverLost Japan Logo"
              fill
              sizes="44px"
              className="object-cover object-center scale-[1.8]"
              priority
            />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span
              className="text-[18px] font-bold tracking-wide text-white"
              style={{ fontFamily: "'Cinzel Decorative', serif" }}
            >
              NEVERLOST
            </span>
            <span
              className="text-[18px] font-bold tracking-wider"
              style={{
                fontFamily: "'Cinzel', serif",
                color: "#C1121F",
              }}
            >
              JAPAN
            </span>
          </div>
        </div>

        {/* Right - Notification + Avatar */}
        <div className="flex items-center gap-3">
          {/* Notification Bell */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            className="relative w-10 h-10 flex items-center justify-center"
            aria-label="Notifications"
            id="header-notifications-btn"
          >
            <Bell className="w-[22px] h-[22px] text-white/80" strokeWidth={1.8} />
            {/* Red Badge */}
            <span className="absolute top-1 right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[#C1121F] text-[10px] font-bold text-white px-1 border-2 border-[#0B0B0B]">
              3
            </span>
          </motion.button>

          {/* User Avatar */}
          <motion.button
            whileTap={{ scale: 0.95 }}
            className="w-9 h-9 rounded-full overflow-hidden border-2 border-[rgba(200,164,93,0.4)] shadow-[0_0_12px_rgba(200,164,93,0.15)]"
            aria-label="Profile"
            id="header-profile-btn"
          >
            <div className="w-full h-full bg-gradient-to-br from-[#3D2B1F] to-[#1A1A1A] flex items-center justify-center">
              <span className="text-[13px] font-semibold text-[#C8A45D]">T</span>
            </div>
          </motion.button>
        </div>
      </div>

      {/* Subtle red glow line at bottom */}
      <div className="h-[1px] bg-gradient-to-r from-transparent via-[rgba(193,18,31,0.3)] to-transparent" />
    </motion.header>
  );
}
