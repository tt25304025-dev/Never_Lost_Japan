
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

const teachers = [
  { name: "Nihongo Mori", image: "teacher-nihongo-mori.png", subtitle: "JLPT courses", path: "/japanese/nihongo-mori" },
  { name: "Sama Sensei", image: "teacher-sama-sensei.png", subtitle: "Japanese lessons", path: "/search?q=Sama%20Sensei" },
  { name: "Imehsa Sensei", image: "teacher-imehsa-sensei.png", subtitle: "Japanese lessons", path: "/search?q=Imehsa%20Sensei" },
  { name: "DP Education", image: "teacher-dp-education.png", subtitle: "Japanese lessons", path: "/search?q=DP%20Education" },
];

export default function TeacherCard() {
  return <section className="mb-6 px-4" aria-labelledby="japanese-teachers">
    <h2 id="japanese-teachers" className="mb-4 text-sm font-bold tracking-wider uppercase" style={{ fontFamily: "'Cinzel', serif" }}>Japanese teachers</h2>
    <div className="grid gap-3 lg:grid-cols-2">
      {teachers.map((teacher) => <Link to={teacher.path} key={teacher.name}
        className="flex min-w-0 items-center gap-3 rounded-xl border border-[#C8A45D]/15 bg-[#101010] p-3 hover:border-[#C8A45D]/60">
        <img src={"/images/japanese/" + teacher.image} alt="" loading="lazy" width={100} height={100}
          className="h-20 w-20 shrink-0 rounded-lg object-cover sm:h-24 sm:w-24" />
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold">{teacher.name}</span>
          <span className="block text-sm text-[#D4B76A]">{teacher.subtitle}</span>
        </span>
        <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0" />
      </Link>)}
    </div>
  </section>;
}
