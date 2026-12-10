"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { Bookmark } from "lucide-react";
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
      href={`/japanese/nihongo-mori/jlpt-${level.toLowerCase()}/${course.slug}`}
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
              <Image
                src={course.image}
                alt={course.title}
                fill
                className="object-cover"
                sizes="100px"
              />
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
              {course.lessonCount}回
            </div>
            <motion.div whileTap={{ scale: 0.9 }} className="p-1">
              <Bookmark className="w-5 h-5 text-[#C8A45D]" strokeWidth={1.5} />
            </motion.div>
          </div>
        </div>
      </motion.div>
    </Link>
  );
}

type Props = { level?: string };

export default function LessonCardJlpt({ level = "N3" }: Props) {
  const [courses, setCourses] = useState<JlptCourse[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchJlptLevel(level)
      .then((data) => setCourses(data.courses))
      .catch((e) => setError(e.message));
  }, [level]);

  if (error) {
    return (
      <div className="px-4 py-6 text-center text-red-400 text-sm">
        Could not load courses. Is the backend running on port 4000?
      </div>
    );
  }

  if (!courses.length) {
    return <div className="px-4 py-6 text-center text-white/40 text-sm">Loading courses...</div>;
  }

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.35 }}
      className="px-4 mb-6"
    >
      <div className="space-y-0">
        {courses.map((course, index) => (
          <SingleLessonCard key={course.slug} course={course} index={index} level={level} />
        ))}
      </div>
    </motion.section>
  );
}
