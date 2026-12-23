import BottomNav from "@/components/BottomNav";
import { AnimatePresence } from "framer-motion";
import CreatorHeader from "@/components/japanese/nihongo-mori/CreatorHeader";
import CreatorHeroCard from "@/components/japanese/nihongo-mori/CreatorHeroCard";
import CreatorSearchBar from "@/components/japanese/nihongo-mori/SearchBar";
import CourseCard from "@/components/japanese/nihongo-mori/CourseCard";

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
