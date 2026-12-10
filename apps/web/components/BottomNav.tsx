"use client";

import { motion } from "framer-motion";
import { Compass, MessageSquare, Plus, User, Landmark } from "lucide-react";

const tabs = [
  { icon: Landmark, label: "HOME", active: true },
  { icon: Compass, label: "EXPLORE", active: false },
  { icon: null, label: "CREATE", active: false }, // Center button placeholder
  { icon: MessageSquare, label: "MESSAGES", active: false },
  { icon: User, label: "PROFILE", active: false },
];

export default function BottomNav() {
  return (
    <motion.nav
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, delay: 0.5, ease: "easeOut" }}
      className="fixed bottom-0 left-0 right-0 z-50 safe-area-bottom"
      id="bottom-nav"
    >
      {/* Subtle top glow line */}
      <div className="h-[1px] bg-gradient-to-r from-transparent via-[rgba(193,18,31,0.2)] to-transparent" />

      <div className="glass-strong px-2 pb-1 pt-2">
        <div className="flex items-end justify-around">
          {tabs.map((tab, index) => {
            // Center CREATE button
            if (index === 2) {
              return (
                <motion.button
                  key="create"
                  whileTap={{ scale: 0.9 }}
                  className="relative -mt-5 flex flex-col items-center gap-1"
                  id="nav-create-btn"
                >
                  {/* Outer glow ring */}
                  <div className="absolute inset-0 top-0 w-[56px] h-[56px] rounded-full bg-[#C1121F]/20 blur-xl animate-pulse-glow" />

                  {/* Main button */}
                  <div className="relative w-[56px] h-[56px] rounded-full bg-gradient-to-br from-[#C1121F] to-[#A00000] flex items-center justify-center shadow-[0_0_25px_rgba(193,18,31,0.5),0_4px_20px_rgba(0,0,0,0.5)] animate-fire-glow">
                    <Plus className="w-7 h-7 text-white" strokeWidth={2.5} />
                  </div>

                  <span className="text-[9px] font-semibold tracking-wider text-[#C1121F] uppercase mt-0.5">
                    CREATE
                  </span>
                </motion.button>
              );
            }

            const Icon = tab.icon!;
            const isActive = tab.active;

            return (
              <motion.button
                key={tab.label}
                whileTap={{ scale: 0.9 }}
                className={`nav-tab flex flex-col items-center gap-1 py-2 px-3 ${
                  isActive ? "" : ""
                }`}
                id={`nav-${tab.label.toLowerCase()}`}
              >
                <Icon
                  className={`w-[22px] h-[22px] transition-colors duration-200 ${
                    isActive ? "text-[#C1121F]" : "text-white/30"
                  }`}
                  strokeWidth={isActive ? 2 : 1.5}
                />
                <span
                  className={`text-[9px] font-semibold tracking-wider uppercase ${
                    isActive ? "text-[#C1121F]" : "text-white/30"
                  }`}
                >
                  {tab.label}
                </span>

                {/* Active indicator dot */}
                {isActive && (
                  <motion.div
                    layoutId="activeTab"
                    className="w-1 h-1 rounded-full bg-[#C1121F] shadow-[0_0_6px_rgba(193,18,31,0.6)]"
                  />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.nav>
  );
}
