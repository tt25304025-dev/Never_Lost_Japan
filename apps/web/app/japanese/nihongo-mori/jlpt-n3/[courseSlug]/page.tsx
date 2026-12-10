"use client";

import { use } from "react";
import { AnimatePresence } from "framer-motion";
import ChapterHeader from "@/components/japanese/jlpt-n1/chapter/ChapterHeader";
import CourseHeroCardN3 from "@/components/japanese/jlpt-n3/CourseHeroCard";
import ChapterAccordionN3 from "@/components/japanese/jlpt-n3/ChapterAccordion";
import BottomNav from "@/components/japanese/jlpt-n1/chapter/BottomNav";

export default function N3CoursePage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = use(params);

  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        <ChapterHeader
          level="N3"
          subtitle="Intermediate Level"
          backHref="/japanese/nihongo-mori/jlpt-n3"
        />
        <main className="pt-[80px] pb-[100px]">
          <CourseHeroCardN3
            level="N3"
            courseSlug={courseSlug}
            thumbnail="/images/japanese/nihongo-mori/jlpt-n3.png"
          />
          <ChapterAccordionN3 level="N3" courseSlug={courseSlug} />
        </main>
        <BottomNav />
      </div>
    </AnimatePresence>
  );
}
