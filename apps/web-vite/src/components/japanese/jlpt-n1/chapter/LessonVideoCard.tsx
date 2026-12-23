
import { Link } from "react-router-dom";
import { Play } from "lucide-react";

type Lesson = { numberStr: string; title: string; image: string };

export default function LessonVideoCard({ lesson, href }: { lesson: Lesson; href: string }) {
  return <Link to={href}
    className="mb-2 flex min-h-16 items-center gap-3 rounded-xl border border-[#C8A45D]/20 bg-[#101010] p-2 hover:border-[#C8A45D]/60">
    <img src={lesson.image} alt="" loading="lazy" width={110} height={65}
      className="h-16 w-20 shrink-0 rounded-lg border border-white/10 object-cover sm:w-28" />
    <span className="min-w-0 flex-1 break-words text-sm font-semibold">{lesson.numberStr} 「{lesson.title}」</span>
    <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#B11226] text-white shadow-sm shadow-[#C1121F]/40">
      <Play className="h-4 w-4 fill-white" />
    </span>
  </Link>;
}
