import { AnimatePresence } from "framer-motion";
import { useParams } from "react-router-dom";
import ChapterHeader from "@/components/japanese/jlpt-n1/chapter/ChapterHeader";
import LessonPlayer from "@/components/japanese/jlpt-n3/LessonPlayer";
import BottomNav from "@/components/japanese/jlpt-n1/chapter/BottomNav";

export default function N3LessonPage() {
  const { courseSlug, lessonId } = useParams() as Record<string, string>;
  const id = Number(lessonId);

  return (
    <AnimatePresence>
      <div className="relative min-h-screen bg-[#050505]">
        <ChapterHeader
          level="N3"
          subtitle="Intermediate Level"
          backHref={`/japanese/nihongo-mori/jlpt-n3/${courseSlug}`}
        />
        <main className="pt-[80px] pb-[100px]">
          <LessonPlayer level="N3" courseSlug={courseSlug} lessonId={id} />
        </main>
        <BottomNav />
      </div>
    </AnimatePresence>
  );
}
