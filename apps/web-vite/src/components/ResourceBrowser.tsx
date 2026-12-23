
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchFacets, resourceTitle, searchResources } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/useLoad";
import { Loading, PageFrame, Pagination, Problem } from "./PageFrame";

const levels = ["N1", "N2", "N3", "N4", "N5"];

export default function ResourceBrowser({ pdfOnly = false }: { pdfOnly?: boolean }) {
  const [params, setParams] = useSearchParams();
  const latestParams = useRef(params);
  useEffect(() => {
    latestParams.current = params;
  }, [params]);
  const q = params.get("q") ?? "";
  const type = pdfOnly ? "pdf" : params.get("type") ?? "";
  const level = params.get("level") ?? "";
  const category = params.get("category") ?? "";
  const subcategory = params.get("subcategory") ?? "";
  const course = params.get("course") ?? "";
  const requestedPage = Number(params.get("page") ?? "1");
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 ? Math.min(requestedPage, 1000000) : 1;
  const { user } = useSession();
  const sessionKey = `${user?.id ?? ""}:${user?.status ?? ""}`;
  const load = useCallback((signal: AbortSignal) => {
    void sessionKey;
    return searchResources({ q, type, level, category, subcategory, course, page, pageSize: 12 }, signal);
  }, [q, type, level, category, subcategory, course, page, sessionKey]);
  const loadFacets = useCallback((signal: AbortSignal) => {
    void sessionKey;
    return fetchFacets(type || undefined, signal);
  }, [type, sessionKey]);
  const result = useLoad(load, 240);
  const facets = useLoad(loadFacets);
  const categories = [...new Set(facets.value?.categories.map((entry) => entry.category))].sort();
  const subcategories = [...new Set(facets.value?.categories
    .filter((entry) => !category || entry.category === category)
    .map((entry) => entry.subcategory).filter(Boolean) as string[] | undefined)].sort();
  const courses = useMemo(() => new Map(facets.value?.courses
    .filter((entry) => !level || entry.level === level)
    .map((entry) => [entry.slug, entry.title || entry.slug])), [facets.value, level]);

  function change(name: string, value: string) {
    const next = new URLSearchParams(latestParams.current);
    if (name !== "page") next.delete("page");
    if (name === "category" || name === "type") next.delete("subcategory");
    if (name === "level" || name === "type") next.delete("course");
    if (name === "type") next.delete("category");
    if (value) next.set(name, value);
    else next.delete(name);
    latestParams.current = next;
    setParams(next, { replace: name === "q" });
  }

  function select(label: string, name: string, value: string, options: [string, string][]) {
    const entries = value && !options.some(([id]) => id === value) ? [[value, value], ...options] : options;
    return <label className="nl-label">{label}
      <select className="nl-input" value={value} onChange={(event) => change(name, event.target.value)}>
        <option value="">All</option>
        {entries.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
      </select>
    </label>;
  }

  return <PageFrame title={pdfOnly ? "PDF library" : "Search resources"}>
    <form className="nl-panel space-y-4" role="search" onSubmit={(event) => event.preventDefault()}>
      <label className="nl-label">Search resources
        <input type="search" className="nl-input" value={q} onChange={(event) => change("q", event.target.value)}
          maxLength={200} placeholder="Title, alias or resource code" />
      </label>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {!pdfOnly && select("Type", "type", type, [["video", "Video"], ["pdf", "PDF"]])}
        {select("JLPT level", "level", level, levels.map((name) => [name, name]))}
        {select("Category", "category", category, categories.map((name) => [name, name]))}
        {select("Subcategory", "subcategory", subcategory, subcategories.map((name) => [name, name]))}
        {!pdfOnly && select("Course", "course", course, [...courses])}
      </div>
      {facets.error && <p className="text-sm text-amber-200">Filter options could not be loaded.</p>}
    </form>
    {result.error ? <Problem error={result.error} /> : !result.value ? <Loading>Searching resources…</Loading> :
      result.value.total === 0 ? <p role="status" className="nl-panel text-white/75">No matching resources. Try another query or clear the filters.</p> :
      <>
        <p aria-live="polite" className="text-sm text-white/70">{result.value.total} results</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {result.value.items.map((resource) => <article className="nl-panel min-w-0 space-y-2" key={resource.public_resource_code}>
            <p className="break-words text-xs font-semibold uppercase tracking-wide text-[#C8A45D]">
              {[resource.resource_type, resource.jlpt_level, resource.category, resource.subcategory].filter(Boolean).join(" · ")}
            </p>
            <Link className="block break-words font-semibold hover:text-[#C8A45D]" to={"/resources/" + resource.public_resource_code}>
              {resourceTitle(resource)}
            </Link>
            {resource.japanese_title && resource.english_title && <p className="break-words text-sm text-white/70">{resource.english_title}</p>}
            <p className="break-all text-xs text-white/65">{resource.public_resource_code}</p>
            {pdfOnly && <Link className="nl-button" to={"/resources/" + resource.public_resource_code}>PDF details</Link>}
          </article>)}
        </div>
        {!result.value.items.length && <button className="nl-button" onClick={() => change("page", "1")}>Back to first page</button>}
        <Pagination result={result.value} change={(next) => change("page", String(next))} />
      </>}
  </PageFrame>;
}
