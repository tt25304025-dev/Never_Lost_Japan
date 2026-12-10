"use client";

import { AnimatePresence } from "framer-motion";
import JLPTHeader from "@/components/japanese/jlpt-n1/JLPTHeader";
import CourseHero from "@/components/japanese/jlpt-n1/CourseHero";
import SearchBar from "@/components/japanese/jlpt-n1/SearchBar";
import LessonFilter from "@/components/japanese/jlpt-n1/LessonFilter";
import LessonCardJlpt from "@/components/japanese/jlpt-n3/LessonCard";
import BottomNav from "@/components/japanese/jlpt-n1/BottomNav";

export default function JLPTN2Page() {
  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        <JLPTHeader level="N2" subtitle="Upper Intermediate Level" />
        <main className="pt-[80px] pb-[100px]">
          <CourseHero
            level="N2"
            subtitle="Upper Intermediate Level"
            thumbnail="/images/japanese/nihongo-mori/jlpt-n2.png"
          />
          <SearchBar />
          <LessonFilter />
          <LessonCardJlpt level="N2" />
        </main>
        <BottomNav />
      </div>
    </AnimatePresence>
  );
}
