import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronUp } from "lucide-react";
import { fetchCourse } from "@/lib/api";
import { useSession } from "@/lib/session";

type Props = {
  level: string;
  courseSlug: string;
  thumbnail?: string;
};

export default function CourseHeroCardN3({
  level,
  courseSlug,
  thumbnail = "/images/japanese/nihongo-mori/jlpt-n3.png",
}: Props) {
  const { user } = useSession();
  const sessionKey = `${user?.id ?? ""}:${user?.status ?? ""}`;
  const [title, setTitle] = useState("");
  const [lessonCount, setLessonCount] = useState(0);
  const [videoCount, setVideoCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchCourse(level, courseSlug, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setTitle(data.courseTitle);
      const lessons = data.sections.flatMap((s) => s.lessons);
      setLessonCount(lessons.length);
      setVideoCount(lessons.filter((l) => l.hasVideo).length);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [level, courseSlug, sessionKey]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.15 }}
      className="px-4 mb-4"
    >
      <div
        className="relative w-full rounded-[28px] overflow-hidden"
        style={{
          background: "linear-gradient(145deg, rgba(16,16,16,0.9), rgba(11,11,11,0.95))",
          border: "1px solid rgba(200,164,93,0.15)",
          boxShadow: "0 0 30px rgba(177,18,38,0.1), 0 8px 40px rgba(0,0,0,0.5)",
        }}
      >
        <div className="absolute inset-0 z-0 opacity-40">
          <img src="/images/japanese/hero-bg.png" alt="Hero Background" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
          <div
            className="absolute inset-0"
            style={{
              background: "radial-gradient(ellipse at 80% 40%, rgba(193,18,31,0.5), transparent 70%)",
            }}
          />
        </div>

        <div className="flex items-center p-4 gap-4 relative z-10">
          <div className="relative w-[110px] shrink-0 flex flex-col items-center">
            <div
              className="relative w-full h-[100px] rounded-[16px] overflow-hidden border-2 border-[#1B5E20] bg-black"
              style={{ boxShadow: "0 0 15px rgba(27,94,32,0.4)" }}
            >
              <img src={thumbnail} alt={title || "Course"} className="absolute inset-0 w-full h-full object-cover" />
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col justify-center h-[100px]">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-[15px] font-bold text-white tracking-wide leading-tight mb-2">
                  {title || "Loading..."}
                </h2>
                <p className="text-[10px] text-[#81C784] font-medium tracking-wide">
                  {videoCount} videos · {lessonCount} lessons
                </p>
              </div>

              <div className="flex flex-col items-end gap-5">
                <div className="flex items-center gap-2">
                  <div
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold text-black"
                    style={{ background: "#C8A45D" }}
                  >
                    {lessonCount} lessons
                  </div>

                </div>
                <ChevronUp className="w-5 h-5 text-[#C1121F]" strokeWidth={2.5} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
