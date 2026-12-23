
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, SlidersHorizontal } from "lucide-react";

export default function SearchBar({ level, className = "px-4 pt-2 pb-3" }: { level?: string; className?: string }) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  function submit() {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (level) params.set("level", level);
    navigate("/search" + (params.size ? "?" + params : ""));
  }
  return <div className={className}>
    <form role="search" onSubmit={(event) => { event.preventDefault(); submit(); }}
      className="glass-card flex items-center gap-2 rounded-[30px] px-4 focus-within:border-[#C1121F]/50">
      <Search className="h-5 w-5 shrink-0 text-[#E34B54]" aria-hidden="true" />
      <input className="min-h-11 min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/60" type="search"
        aria-label={level ? "Search JLPT " + level : "Search catalogue"} placeholder={level ? "Search JLPT " + level + "…" : "Search videos and PDFs…"}
        maxLength={200} value={query} onChange={(event) => setQuery(event.target.value)} />
      <button type="submit" aria-label={query.trim() ? "Search" : "Search filters"} className="grid min-h-11 min-w-11 place-items-center text-white/70">
        <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
      </button>
    </form>
  </div>;
}
