
import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useSession } from "@/lib/session";
import { ApiError, type Paginated } from "@/lib/api";
import Header from "./Header";
import BottomNav from "./BottomNav";

export function PageFrame({ title, children }: { title: string; children: ReactNode }) {
  return <>
    <Header />
    <main className="mx-auto max-w-6xl space-y-5 px-4 pt-24 pb-28" id="main-content">
      <h1 className="text-2xl font-bold text-white sm:text-3xl">{title}</h1>
      {children}
    </main>
    <BottomNav />
  </>;
}

export function Loading({ children = "Loading…" }: { children?: ReactNode }) {
  return <p className="rounded-xl border border-white/10 p-4 text-white/70" role="status">{children}</p>;
}

export function Problem({ error }: { error: Error }) {
  if (error instanceof ApiError && error.status === 404) return <p role="alert" className="text-red-300">This page or resource could not be found.</p>;
  if (error instanceof ApiError && error.status === 403) return <p role="alert" className="text-red-300">{error.message}</p>;
  return <p role="alert" className="rounded-xl border border-red-400/30 p-4 text-red-200">
    {error instanceof TypeError ? "Could not reach the service. Check your connection and try again." : error.message}
  </p>;
}

export function RequireAccount({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, error } = useSession();
  const where = useLocation();
  if (error) return <PageFrame title="Account"><Problem error={error} /></PageFrame>;
  if (user === undefined) return <PageFrame title="Account"><Loading /></PageFrame>;
  if (!user) return <Navigate replace to={"/login?next=" + encodeURIComponent(where.pathname + where.search)} />;
  if (admin && (user.role !== "admin" || user.status !== "administrator")) return <Navigate replace to="/403" />;
  return children;
}

export function Pagination({ result, change }: { result: Paginated<unknown>; change: (page: number) => void }) {
  if (!result.total) return null;
  return <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-3">
    <button className="nl-button" disabled={result.page <= 1} onClick={() => change(result.page - 1)}>Previous</button>
    <span aria-live="polite" className="text-sm text-white/70">Page {result.page} of {result.totalPages}</span>
    <button className="nl-button" disabled={result.page >= result.totalPages} onClick={() => change(result.page + 1)}>Next</button>
  </nav>;
}

export function StatusPage({ forbidden = false }: { forbidden?: boolean }) {
  return <PageFrame title={forbidden ? "403 · Access denied" : "404 · Page not found"}>
    <p className="text-white/70">{forbidden ? "This page is restricted to administrators." : "The page you tried to open could not be found."}</p>
    <Link className="nl-button" to="/">Back to home</Link>
    {forbidden && <Link className="nl-button ml-3" to="/account">Account status</Link>}
  </PageFrame>;
}
