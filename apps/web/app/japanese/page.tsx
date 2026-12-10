"use client";

import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, MessageSquare, Plus, User, Compass, Home } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import JapaneseHero from "@/components/japanese/JapaneseHero";
import SearchBar from "@/components/japanese/SearchBar";
import FilterChips from "@/components/japanese/FilterChips";
import TeacherCard from "@/components/japanese/TeacherCard";
import ContinueLearning from "@/components/japanese/ContinueLearning";

/* ──────────────────────────────────────────────
   Header
   ────────────────────────────────────────────── */
function JapaneseHeader() {
  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="fixed top-0 left-0 right-0 z-50 safe-area-top"
      style={{
        background: "rgba(5,5,5,0.75)",
        backdropFilter: "blur(30px)",
        WebkitBackdropFilter: "blur(30px)",
      }}
      id="japanese-header"
    >
      <div className="h-[env(safe-area-inset-top,0px)]" />

      <div className="flex items-center justify-between px-4 py-3">
        {/* Left - Back Button */}
        <Link href="/" aria-label="Go back" id="japanese-back-btn">
          <motion.div
            whileTap={{ scale: 0.9 }}
            className="w-10 h-10 flex items-center justify-center rounded-xl border border-[rgba(255,255,255,0.06)]"
            style={{
              background: "rgba(22,22,22,0.5)",
            }}
          >
            <ChevronLeft className="w-5 h-5 text-white/80" strokeWidth={2} />
          </motion.div>
        </Link>

        {/* Center - Title */}
        <div className="flex flex-col items-center">
          <h1
            className="text-[16px] font-bold tracking-[0.15em] leading-tight"
            style={{ fontFamily: "'Cinzel', serif" }}
          >
            <span className="text-white">JAPANESE</span>{" "}
            <span className="text-[#B11226]" style={{ fontFamily: "'Cinzel Decorative', serif" }}>
              LESSONS
            </span>
          </h1>
          <span className="text-[9px] text-white/35 tracking-[0.1em] font-light mt-0.5">
            Learn Japanese from trusted creators
          </span>
        </div>

        {/* Right - Profile Avatar */}
        <motion.button
          whileTap={{ scale: 0.95 }}
          className="relative w-10 h-10 rounded-full overflow-hidden border-2 border-[rgba(200,164,93,0.35)]"
          style={{
            boxShadow: "0 0 12px rgba(200,164,93,0.12)",
          }}
          aria-label="Profile"
          id="japanese-profile-btn"
        >
          <div className="w-full h-full bg-gradient-to-br from-[#3D2B1F] to-[#1A1A1A] flex items-center justify-center">
            <span className="text-[13px] font-semibold text-[#C8A45D]">T</span>
          </div>
          {/* Notification badge */}
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] flex items-center justify-center rounded-full bg-[#B11226] text-[8px] font-bold text-white px-1 border-[1.5px] border-[#050505]">
            3
          </span>
        </motion.button>
      </div>

      {/* Gold border bottom */}
      <div className="h-[1px] bg-gradient-to-r from-transparent via-[rgba(200,164,93,0.25)] to-transparent" />
    </motion.header>
  );
}

/* ──────────────────────────────────────────────
   Bottom Navigation
   ────────────────────────────────────────────── */
const bottomTabs = [
  { icon: Home, label: "HOME", active: false },
  { icon: Compass, label: "EXPLORE", active: false },
  { icon: null, label: "CREATE", active: false },
  { icon: MessageSquare, label: "MESSAGES", active: false, badge: 3 },
  { icon: User, label: "PROFILE", active: false },
];

function JapaneseBottomNav() {
  return (
    <motion.nav
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, delay: 0.5, ease: "easeOut" }}
      className="fixed bottom-0 left-0 right-0 z-50 safe-area-bottom"
      id="japanese-bottom-nav"
    >
      {/* Top glow line */}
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
                  id="japanese-nav-create"
                >
                  <div className="absolute inset-0 top-0 w-[56px] h-[56px] rounded-full bg-[#B11226]/20 blur-xl animate-pulse-glow" />
                  <div
                    className="relative w-[56px] h-[56px] rounded-full bg-gradient-to-br from-[#C1121F] to-[#8B0A1A] flex items-center justify-center animate-fire-glow"
                    style={{
                      boxShadow:
                        "0 0 25px rgba(177,18,38,0.5), 0 4px 20px rgba(0,0,0,0.5)",
                    }}
                  >
                    <Plus className="w-7 h-7 text-white" strokeWidth={2.5} />
                  </div>
                  <span className="text-[9px] font-semibold tracking-wider text-[#B11226] uppercase mt-0.5">
                    CREATE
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
                id={`japanese-nav-${tab.label.toLowerCase()}`}
              >
                <div className="relative">
                  <Icon
                    className={`w-[22px] h-[22px] transition-colors duration-200 ${
                      tab.active ? "text-[#B11226]" : "text-white/30"
                    }`}
                    strokeWidth={tab.active ? 2 : 1.5}
                  />
                  {tab.badge && (
                    <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] flex items-center justify-center rounded-full bg-[#B11226] text-[8px] font-bold text-white px-0.5 border-[1.5px] border-[#0B0B0B]">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[9px] font-semibold tracking-wider uppercase ${
                    tab.active ? "text-[#B11226]" : "text-white/30"
                  }`}
                >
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
export default function JapanesePage() {
  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        {/* Fixed Header */}
        <JapaneseHeader />

        {/* Main Content */}
        <main className="pt-[80px] pb-[100px]">
          {/* Hero Card */}
          <JapaneseHero />

          {/* Search Bar */}
          <SearchBar />

          {/* Filter Chips */}
          <FilterChips />

          {/* Popular Japanese Teachers */}
          <TeacherCard />

          {/* Continue Learning */}
          <ContinueLearning />
        </main>

        {/* Fixed Bottom Navigation */}
        <JapaneseBottomNav />

        {/* Ambient background effects */}
        <div className="fixed inset-0 pointer-events-none z-0">
          <div
            className="absolute top-0 left-0 w-[300px] h-[300px] rounded-full opacity-[0.03]"
            style={{
              background:
                "radial-gradient(circle, rgba(177,18,38,0.8) 0%, transparent 70%)",
            }}
          />
          <div
            className="absolute bottom-[30%] right-0 w-[200px] h-[200px] rounded-full opacity-[0.02]"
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
