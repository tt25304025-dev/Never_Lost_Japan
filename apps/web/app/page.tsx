"use client";

import { AnimatePresence } from "framer-motion";
import Header from "@/components/Header";
import SearchBar from "@/components/SearchBar";
import HeroSection from "@/components/HeroSection";
import CategorySection from "@/components/CategorySection";
import PopularTopics from "@/components/PopularTopics";
import TrendingVideos from "@/components/TrendingVideos";
import BottomNav from "@/components/BottomNav";

export default function Home() {
  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        {/* Fixed Header */}
        <Header />

        {/* Main Content */}
        <main className="pt-[72px] pb-[100px]">
          {/* Search Bar */}
          <SearchBar />

          {/* Hero Banner */}
          <HeroSection />

          {/* Category Icons */}
          <CategorySection />

          {/* Popular Topics */}
          <PopularTopics />

          {/* Trending Videos */}
          <TrendingVideos />
        </main>

        {/* Fixed Bottom Navigation */}
        <BottomNav />

        {/* Ambient background effects */}
        <div className="fixed inset-0 pointer-events-none z-0">
          {/* Top-left warm glow */}
          <div
            className="absolute top-0 left-0 w-[300px] h-[300px] rounded-full opacity-[0.03]"
            style={{
              background:
                "radial-gradient(circle, rgba(193,18,31,0.8) 0%, transparent 70%)",
            }}
          />
          {/* Bottom-right gold glow */}
          <div
            className="absolute bottom-[20%] right-0 w-[200px] h-[200px] rounded-full opacity-[0.02]"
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
