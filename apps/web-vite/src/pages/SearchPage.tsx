import { FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchSearch, resourceTitle, type ResourceSummary } from "@/lib/api";

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQ);
  const [items, setItems] = useState<ResourceSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!initialQ.trim()) {
      setItems([]);
      return;
    }
    setLoading(true);
    setError(null);
    fetchSearch(initialQ)
      .then((res) => setItems(res.items))
      .catch((e) => setError(e instanceof Error ? e.message : "Search failed"))
      .finally(() => setLoading(false));
  }, [initialQ]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (q) setSearchParams({ q });
    else setSearchParams({});
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white px-4 py-8 max-w-3xl mx-auto">
      <h1 className="text-xl font-bold mb-2 font-cinzel">Search library</h1>
      <p className="text-white/50 text-sm mb-6">Videos, PDFs, and course materials</p>

      <form onSubmit={onSubmit} className="flex gap-2 mb-8">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by title, level, or topic..."
          className="flex-1 rounded-lg bg-[#111] border border-white/10 px-4 py-3 text-sm"
        />
        <button
          type="submit"
          className="rounded-lg bg-[#C1121F] px-5 py-3 text-sm font-semibold"
        >
          Search
        </button>
      </form>

      {loading && <p className="text-white/40 text-sm">Searching…</p>}
      {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.public_resource_code}
            className="border border-white/10 rounded-xl p-4 bg-[#101010]"
          >
            <p className="font-semibold text-sm">{resourceTitle(item)}</p>
            <p className="text-white/40 text-xs mt-1">
              {item.resource_type.toUpperCase()}
              {item.jlpt_level ? ` · ${item.jlpt_level}` : ""}
              {item.category ? ` · ${item.category}` : ""}
            </p>
          </li>
        ))}
      </ul>

      {!loading && initialQ && items.length === 0 && !error && (
        <p className="text-white/40 text-sm">No results for “{initialQ}”.</p>
      )}

      <p className="mt-10 text-center">
        <Link to="/" className="text-[#C8A45D] text-sm">
          Back to home
        </Link>
      </p>
    </div>
  );
}