
import { BookOpen, Compass, FileText, Landmark, User } from "lucide-react";
import { NavLink } from "react-router-dom";

const tabs = [
  { icon: Landmark, label: "Home", path: "/" },
  { icon: Compass, label: "Explore", path: "/search" },
  { icon: FileText, label: "PDF library", path: "/library/pdfs", featured: true },
  { icon: BookOpen, label: "Courses", path: "/japanese" },
  { icon: User, label: "Profile", path: "/account" },
];

export default function BottomNav() {
  return <nav aria-label="Primary navigation" className="safe-area-bottom glass-strong fixed inset-x-0 bottom-0 z-50 border-t border-[#C1121F]/25">
    <div className="mx-auto grid max-w-3xl grid-cols-5 items-end px-1 pt-1">
      {tabs.map(({ icon: Icon, label, path, featured }) => <NavLink end={path === "/"} to={path} key={label}
        className="grid min-h-12 min-w-0 justify-items-center gap-0.5 rounded-lg px-0.5 py-2 text-center text-[10px] font-semibold text-white/70 uppercase aria-[current=page]:text-[#F2787F]">
        <span className={featured ? "-mt-6 grid h-11 w-11 place-items-center rounded-full bg-[#A00000] text-white shadow-lg shadow-[#C1121F]/35" : ""}>
          <Icon className="h-[21px] w-[21px]" aria-hidden="true" />
        </span>
        <span>{label}</span>
      </NavLink>)}
    </div>
  </nav>;
}
