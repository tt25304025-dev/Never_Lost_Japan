"use client";

import { use } from "react";
import { AnimatePresence } from "framer-motion";
import ChapterHeader from "@/components/japanese/jlpt-n1/chapter/ChapterHeader";
import CourseHeroCardN3 from "@/components/japanese/jlpt-n3/CourseHeroCard";
import ChapterAccordionN3 from "@/components/japanese/jlpt-n3/ChapterAccordion";
import BottomNav from "@/components/japanese/jlpt-n1/chapter/BottomNav";

export default function N2CoursePage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = use(params);

  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        <ChapterHeader
          level="N2"
          subtitle="Upper Intermediate Level"
          backHref="/japanese/nihongo-mori/jlpt-n2"
        />
        <main className="pt-[80px] pb-[100px]">
          <CourseHeroCardN3
            level="N2"
            courseSlug={courseSlug}
            thumbnail="/images/japanese/nihongo-mori/jlpt-n2.png"
          />
          <ChapterAccordionN3 level="N2" courseSlug={courseSlug} />
        </main>
        <BottomNav />
      </div>
    </AnimatePresence>
  );
}
