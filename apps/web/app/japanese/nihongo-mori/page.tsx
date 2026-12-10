"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Home, Compass, Plus, MessageSquare, User } from "lucide-react";
import CreatorHeader from "@/components/japanese/nihongo-mori/CreatorHeader";
import CreatorHeroCard from "@/components/japanese/nihongo-mori/CreatorHeroCard";
import CreatorSearchBar from "@/components/japanese/nihongo-mori/SearchBar";
import CreatorFilterChips from "@/components/japanese/nihongo-mori/FilterChips";
import CourseCard from "@/components/japanese/nihongo-mori/CourseCard";

/* ──────────────────────────────────────────────
   Bottom Navigation
   ────────────────────────────────────────────── */
const bottomTabs = [
  { icon: Home, label: "Home", active: false },
  { icon: Compass, label: "Explore", active: false },
  { icon: null, label: "Create", active: false },
  { icon: MessageSquare, label: "Messages", active: false, badge: 3 },
  { icon: User, label: "Profile", active: false },
];

function BottomNav() {
  return (
    <motion.nav
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, delay: 0.5, ease: "easeOut" }}
      className="fixed bottom-0 left-0 right-0 z-50 safe-area-bottom"
      id="nihongo-mori-bottom-nav"
    >
      <div className="h-[1px] bg-gradient-to-r from-transparent via-[rgba(193,18,31,0.2)] to-transparent" />

      <div
        className="px-2 pb-1 pt-2"
        style={{
          background: "rgba(11,11,11,0.85)",
          backdropFilter: "blur(40px)",
          WebkitBackdropFilter: "blur(40px)",
          borderTop: "1px solid rgba(255,255,255,0.04)",
        }}
      >
        <div className="flex items-end justify-around">
          {bottomTabs.map((tab, index) => {
            if (index === 2) {
              return (
                <motion.button
                  key="create"
                  whileTap={{ scale: 0.9 }}
                  className="relative -mt-5 flex flex-col items-center gap-1"
                  id="nm-nav-create"
                >
                  <div className="absolute inset-0 top-0 w-[56px] h-[56px] rounded-full bg-[#C1121F]/20 blur-xl animate-pulse-glow" />
                  <div
                    className="relative w-[56px] h-[56px] rounded-full bg-gradient-to-br from-[#C1121F] to-[#8B0A1A] flex items-center justify-center animate-fire-glow"
                    style={{
                      boxShadow:
                        "0 0 25px rgba(193,18,31,0.5), 0 4px 20px rgba(0,0,0,0.5)",
                    }}
                  >
                    <Plus className="w-7 h-7 text-white" strokeWidth={2.5} />
                  </div>
                  <span className="text-[9px] font-semibold tracking-wider text-[#C1121F] uppercase mt-0.5">
                    Create
                  </span>
                </motion.button>
              );
            }

            const Icon = tab.icon!;
            return (
              <motion.button
                key={tab.label}
                whileTap={{ scale: 0.9 }}
                className="nav-tab flex flex-col items-center gap-1 py-2 px-3"
                id={`nm-nav-${tab.label.toLowerCase()}`}
              >
                <div className="relative">
                  <Icon
                    className="w-[22px] h-[22px] transition-colors duration-200 text-white/30"
                    strokeWidth={1.5}
                  />
                  {tab.badge && (
                    <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] flex items-center justify-center rounded-full bg-[#C1121F] text-[8px] font-bold text-white px-0.5 border-[1.5px] border-[#0B0B0B]">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[9px] font-semibold tracking-wider uppercase text-white/30">
                  {tab.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.nav>
  );
}

/* ──────────────────────────────────────────────
   Main Page
   ────────────────────────────────────────────── */
export default function NihongoMoriPage() {
  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        {/* Fixed Header */}
        <CreatorHeader />

        {/* Main Content */}
        <main className="pt-[80px] pb-[100px]">
          {/* Creator Hero Card */}
          <CreatorHeroCard />

          {/* Search Bar */}
          <CreatorSearchBar />

          {/* Filter Chips */}
          <CreatorFilterChips />

          {/* JLPT Courses */}
          <CourseCard />
        </main>

        {/* Fixed Bottom Navigation */}
        <BottomNav />

        {/* Ambient background effects */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div
            className="absolute top-0 left-0 w-[280px] h-[280px] rounded-full opacity-[0.025]"
            style={{
              background:
                "radial-gradient(circle, rgba(193,18,31,0.8) 0%, transparent 70%)",
            }}
          />
          <div
            className="absolute bottom-[25%] right-0 w-[180px] h-[180px] rounded-full opacity-[0.015]"
            style={{
              background:
                "radial-gradient(circle, rgba(200,164,93,0.8) 0%, transparent 70%)",
            }}
          />
        </div>
      </div>
    </AnimatePresence>
  );
}
