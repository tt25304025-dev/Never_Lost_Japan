"use client";

import { use } from "react";
import { AnimatePresence } from "framer-motion";
import ChapterHeader from "@/components/japanese/jlpt-n1/chapter/ChapterHeader";
import LessonPlayer from "@/components/japanese/jlpt-n3/LessonPlayer";
import BottomNav from "@/components/japanese/jlpt-n1/chapter/BottomNav";

export default function N2LessonPage({
  params,
}: {
  params: Promise<{ courseSlug: string; lessonId: string }>;
}) {
  const { courseSlug, lessonId } = use(params);
  const id = Number(lessonId);

  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        <ChapterHeader
          level="N2"
          subtitle="Upper Intermediate Level"
          backHref={`/japanese/nihongo-mori/jlpt-n2/${courseSlug}`}
        />
        <main className="pt-[80px] pb-[100px]">
          <LessonPlayer level="N2" courseSlug={courseSlug} lessonId={id} />
        </main>
        <BottomNav />
      </div>
    </AnimatePresence>
  );
}
