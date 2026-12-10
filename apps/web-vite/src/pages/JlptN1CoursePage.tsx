import { AnimatePresence } from "framer-motion";
import { useParams } from "react-router-dom";
import ChapterHeader from "@/components/japanese/jlpt-n1/chapter/ChapterHeader";
import CourseHeroCardN3 from "@/components/japanese/jlpt-n3/CourseHeroCard";
import ChapterAccordionN3 from "@/components/japanese/jlpt-n3/ChapterAccordion";
import BottomNav from "@/components/japanese/jlpt-n1/chapter/BottomNav";

export default function N1CoursePage() {
  const { courseSlug } = useParams() as Record<string, string>;

  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        <ChapterHeader
          level="N1"
          subtitle="Advanced Level"
          backHref="/japanese/nihongo-mori/jlpt-n1"
        />
        <main className="pt-[80px] pb-[100px]">
          <CourseHeroCardN3
            level="N1"
            courseSlug={courseSlug}
            thumbnail="/images/japanese/nihongo-mori/jlpt-n1.png"
          />
          <ChapterAccordionN3 level="N1" courseSlug={courseSlug} />
        </main>
        <BottomNav />
      </div>
    </AnimatePresence>
  );
}
