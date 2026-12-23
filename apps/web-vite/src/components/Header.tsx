
import { useRef } from "react";
import { motion } from "framer-motion";
import { Menu, User } from "lucide-react";
import { Link } from "react-router-dom";
import { useSession } from "@/lib/session";

const menu = [
  ["/", "Home"], ["/japanese", "Japanese"], ["/japanese/nihongo-mori", "JLPT courses"],
  ["/search", "Search resources"], ["/library/pdfs", "PDF library"], ["/account", "Account"],
];

export default function Header() {
  const { user } = useSession();
  const details = useRef<HTMLDetailsElement>(null);
  return <motion.header initial={{ opacity: 0 }} animate={{ opacity: 1 }}
    className="glass-strong safe-area-top fixed inset-x-0 top-0 z-50">
    <div className="flex items-center justify-between gap-1 px-3 py-3 sm:px-4">
      <details ref={details} className="relative" onKeyDown={(event) => {
        if (event.key === "Escape" && details.current) {
          details.current.open = false;
          details.current.querySelector("summary")?.focus();
        }
      }}>
        <summary className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-xl" aria-label="Open menu">
          <Menu className="h-6 w-6 text-white/90" aria-hidden="true" />
        </summary>
        <nav aria-label="Main menu" className="nl-panel absolute top-full left-0 z-10 mt-1 grid w-52 gap-1 shadow-xl">
          {[...menu, ...(user?.status === "administrator" && user.role === "admin" ? [["/admin", "Admin panel"]] : [])].map(([path, label]) =>
            <Link className="flex min-h-11 items-center rounded-lg px-2 hover:bg-white/10" to={path} key={path}
              onClick={() => { if (details.current) details.current.open = false; }}>{label}</Link>)}
        </nav>
      </details>
      <Link to="/" aria-label="NeverLost Japan home" className="flex min-w-0 items-center gap-2">
        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#C8A45D]/30">
          <img src="/images/logo.png" alt="" className="absolute inset-0 h-full w-full scale-[1.8] object-cover" />
        </span>
        <span className="text-nowrap text-[13px] font-bold tracking-wide sm:text-[18px]" style={{ fontFamily: "'Cinzel Decorative', serif" }}>
          NEVERLOST <span className="text-[#E34B54]" style={{ fontFamily: "'Cinzel', serif" }}>JAPAN</span>
        </span>
      </Link>
      <Link to={user ? "/account" : "/login"} aria-label={user ? "Account" : "Sign in"}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#C8A45D]/40 bg-[#251c17] text-[#D4B76A]">
        {user ? user.fullName.slice(0, 1).toUpperCase() : <User className="h-5 w-5" aria-hidden="true" />}
      </Link>
    </div>
    <div className="h-px bg-gradient-to-r from-transparent via-[#C1121F]/50 to-transparent" />
  </motion.header>;
}
