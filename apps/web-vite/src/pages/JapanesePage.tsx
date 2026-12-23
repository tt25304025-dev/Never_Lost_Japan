import BottomNav from "@/components/BottomNav";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, User } from "lucide-react";
import { Link } from "react-router-dom";
import JapaneseHero from "@/components/japanese/JapaneseHero";
import SearchBar from "@/components/japanese/SearchBar";
import TeacherCard from "@/components/japanese/TeacherCard";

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
        <Link to="/" aria-label="Go back" id="japanese-back-btn">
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
        <Link to="/account" aria-label="Profile" className="grid h-11 w-11 place-items-center rounded-full border border-[#C8A45D]/40 text-[#D4B76A]"><User className="h-5 w-5" /></Link>
      </div>

      {/* Gold border bottom */}
      <div className="h-[1px] bg-gradient-to-r from-transparent via-[rgba(200,164,93,0.25)] to-transparent" />
    </motion.header>
  );
}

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


          {/* Popular Japanese Teachers */}
          <TeacherCard />

          {/* Continue Learning */}

        </main>

        {/* Fixed Bottom Navigation */}
        <BottomNav />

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
