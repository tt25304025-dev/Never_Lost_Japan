"use client";

import { AnimatePresence } from "framer-motion";
import JLPTHeader from "@/components/japanese/jlpt-n1/JLPTHeader";
import CourseHeroN3 from "@/components/japanese/jlpt-n3/CourseHero";
import SearchBar from "@/components/japanese/jlpt-n1/SearchBar";
import LessonFilter from "@/components/japanese/jlpt-n1/LessonFilter";
import LessonCardJlpt from "@/components/japanese/jlpt-n3/LessonCard";
import BottomNav from "@/components/japanese/jlpt-n1/BottomNav";

export default function JLPTN3Page() {
  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        <JLPTHeader level="N3" subtitle="Intermediate Level" />
        <main className="pt-[80px] pb-[100px]">
          <CourseHeroN3 />
          <SearchBar />
          <LessonFilter />
          <LessonCardJlpt level="N3" />
        </main>
        <BottomNav />
      </div>
    </AnimatePresence>
  );
}
