import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchPdfLibrary, resourceTitle, type ResourceSummary } from "@/lib/api";

export default function PdfLibraryPage() {
  const [items, setItems] = useState<ResourceSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPdfLibrary()
      .then((res) => setItems(res.items))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load PDFs"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#050505] text-white px-4 py-8 max-w-3xl mx-auto">
      <h1 className="text-xl font-bold mb-2 font-cinzel">PDF library</h1>
      <p className="text-white/50 text-sm mb-6">Published study materials</p>

      {loading && <p className="text-white/40 text-sm">Loading…</p>}
      {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.public_resource_code}
            className="border border-[rgba(200,164,93,0.15)] rounded-xl p-4 glass-card"
          >
            <p className="font-semibold text-sm">{resourceTitle(item)}</p>
            <p className="text-white/40 text-xs mt-1">
              {item.public_resource_code}
              {item.jlpt_level ? ` · ${item.jlpt_level}` : ""}
            </p>
          </li>
        ))}
      </ul>

      {!loading && items.length === 0 && !error && (
        <p className="text-white/40 text-sm">No PDFs available yet.</p>
      )}

      <p className="mt-10 text-center">
        <Link to="/dashboard" className="text-[#C8A45D] text-sm">
          Dashboard
        </Link>
      </p>
    </div>
  );
}