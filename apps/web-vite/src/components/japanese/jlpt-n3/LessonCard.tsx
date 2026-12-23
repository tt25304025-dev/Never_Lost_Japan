import { useCallback } from "react";
import { motion } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { Loading, Problem } from "@/components/PageFrame";
import { fetchJlptLevel, type JlptCourse } from "@/lib/api";

function SingleLessonCard({
  course,
  index,
  level,
}: {
  course: JlptCourse;
  index: number;
  level: string;
}) {
  return (
    <Link
      to={`/japanese/nihongo-mori/jlpt-${level.toLowerCase()}/${course.slug}`}
      className="block"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.35 + index * 0.07 }}
        className="relative rounded-[24px] overflow-hidden mb-3"
        style={{
          background: "linear-gradient(145deg, rgba(16,16,16,0.8), rgba(11,11,11,0.95))",
          border: "1px solid rgba(200,164,93,0.15)",
          boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
        }}
      >
        <div className="flex p-3 gap-3 relative z-10">
          <div className="relative w-[100px] shrink-0 flex flex-col items-center">
            <div className="relative w-full h-[85px] rounded-[16px] overflow-hidden border-2 border-[#1B5E20] bg-black">
              <img src={`/images/japanese/nihongo-mori/jlpt-${level.toLowerCase()}.png`} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-black/80 to-transparent" />
            </div>
          </div>

          <div className="flex-1 min-w-0 py-1 flex flex-col justify-between">
            <div>
              <h3 className="text-[13px] font-bold text-white leading-[1.4] tracking-wide pr-2">
                {course.title}
              </h3>
              <p className="mt-2 text-[10px] text-[#81C784] font-medium tracking-wide">
                {course.videoCount ?? course.lessonCount} videos
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end justify-between py-1 shrink-0">
            <div
              className="px-1.5 py-0.5 rounded text-[10px] font-bold text-black"
              style={{ background: "#C8A45D" }}
            >
              {course.lessonCount} lessons
            </div>
            <motion.div whileTap={{ scale: 0.9 }} className="p-1">
              <ChevronRight aria-hidden="true" className="w-5 h-5 text-[#C8A45D]" strokeWidth={1.5} />
            </motion.div>
          </div>
        </div>
      </motion.div>
    </Link>
  );
}

type Props = { level?: string };

export default function LessonCardJlpt({ level = "N3" }: Props) {
  const [params] = useSearchParams();
  const subject = params.get("subject")?.toLowerCase();
  const { user } = useSession();
  const sessionKey = `${user?.id ?? ""}:${user?.status ?? ""}`;
  const load = useCallback((signal: AbortSignal) => {
    void sessionKey;
    return fetchJlptLevel(level, signal);
  }, [level, sessionKey]);
  const { value, error } = useLoad(load);
  if (error) return <div className="px-4"><Problem error={error} /></div>;
  if (!value) return <div className="px-4"><Loading>Loading courses…</Loading></div>;
  const courses = value.courses.filter((course) => !subject || course.slug.toLowerCase().includes(subject)
    || course.title.toLowerCase().includes(subject));
  return <section className="px-4 pb-6" id="course-list" aria-label={level + " courses"}>
    {!courses.length && <p className="nl-panel text-white/75">No courses are available for this subject.</p>}
    {courses.map((course, index) => <SingleLessonCard key={course.slug} course={course} index={index} level={level} />)}
  </section>;
}
