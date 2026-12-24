import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useSession } from "@/lib/session";
import { ApiError, type Paginated } from "@/lib/api";
import Header from "./Header";
import BottomNav from "./BottomNav";

export function PageFrame({
  title,
  subtitle,
  bannerImage,
  backTo,
  hideTitle = false,
  children,
}: {
  title: string;
  subtitle?: string;
  bannerImage?: string;
  backTo?: string;
  hideTitle?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#080808] text-[#F8F4EA]">
      <Header backTo={backTo} />
      <main
        id="main-content"
        className="mx-auto max-w-5xl px-4 pt-16 pb-24"
      >
        {bannerImage && (
          <div className="relative -mx-4 mb-4 h-36 overflow-hidden sm:mx-0 sm:mt-3 sm:h-44 sm:rounded-2xl">
            <img
              src={bannerImage}
              alt=""
              className="h-full w-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(8,8,8,0.15) 0%, rgba(8,8,8,0.65) 60%, #080808 100%)",
              }}
            />
          </div>
        )}
        {!hideTitle && (
          <div className={bannerImage ? "-mt-10 relative z-10 mb-5 text-center" : "mt-4 mb-5"}>
            <h1 className="font-display text-[28px] leading-tight font-bold text-[#F8F4EA] sm:text-4xl">
              {title}
            </h1>
            {subtitle && (
              <div className="mt-2 flex items-center justify-center gap-3 text-sm text-[#F1C66D]">
                <span className="h-px w-8 bg-[#F1C66D]/60" aria-hidden="true" />
                <span>{subtitle}</span>
                <span className="h-px w-8 bg-[#F1C66D]/60" aria-hidden="true" />
              </div>
            )}
          </div>
        )}
        <div className="space-y-5">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}

export function Loading({ children = "Loading…" }: { children?: ReactNode }) {
  return (
    <p
      className="rounded-xl border border-[#F8F4EA]/10 bg-[#141414] p-4 text-sm text-[#BEBAB5]"
      role="status"
    >
      {children}
    </p>
  );
}

export function Problem({ error }: { error: Error }) {
  if (error instanceof ApiError && error.status === 404) {
    return (
      <p role="alert" className="rounded-xl border border-[#C81028]/40 bg-[#141414] p-4 text-sm text-[#F8F4EA]">
        This page or resource could not be found.
      </p>
    );
  }
  if (error instanceof ApiError && error.status === 403) {
    return (
      <p role="alert" className="rounded-xl border border-[#C81028]/40 bg-[#141414] p-4 text-sm text-[#F8F4EA]">
        {error.message}
      </p>
    );
  }
  return (
    <p role="alert" className="rounded-xl border border-[#C81028]/40 bg-[#141414] p-4 text-sm text-[#F8F4EA]">
      {error instanceof TypeError
        ? "Could not reach the service. Check your connection and try again."
        : error.message}
    </p>
  );
}

export function RequireAccount({
  children,
  admin = false,
}: {
  children: ReactNode;
  admin?: boolean;
}) {
  const { user, error } = useSession();
  const where = useLocation();
  if (error) return <PageFrame title="Account"><Problem error={error} /></PageFrame>;
  if (user === undefined) return <PageFrame title="Account"><Loading /></PageFrame>;
  if (!user) {
    return (
      <Navigate
        replace
        to={"/login?next=" + encodeURIComponent(where.pathname + where.search)}
      />
    );
  }
  if (admin && (user.role !== "admin" || user.status !== "administrator")) {
    return <Navigate replace to="/403" />;
  }
  return children;
}

export function Pagination({
  result,
  change,
}: {
  result: Paginated<unknown>;
  change: (page: number) => void;
}) {
  if (!result.total || result.totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-3 pt-2">
      <button
        type="button"
        className="nl-button"
        disabled={result.page <= 1}
        onClick={() => change(result.page - 1)}
      >
        Previous
      </button>
      <span aria-live="polite" className="text-sm text-[#BEBAB5]">
        Page {result.page} of {result.totalPages}
      </span>
      <button
        type="button"
        className="nl-button"
        disabled={result.page >= result.totalPages}
        onClick={() => change(result.page + 1)}
      >
        Next
      </button>
    </nav>
  );
}

export function StatusPage({ forbidden = false }: { forbidden?: boolean }) {
  return (
    <PageFrame title={forbidden ? "403 · Access denied" : "404 · Page not found"}>
      <p className="text-[#BEBAB5]">
        {forbidden
          ? "This page is restricted to administrators."
          : "The page you tried to open could not be found."}
      </p>
      <div className="flex flex-wrap gap-3">
        <Link className="nl-btn-primary" to="/">
          Back to home
        </Link>
        {forbidden && (
          <Link className="nl-btn-outline" to="/profile">
            Go to profile
          </Link>
        )}
      </div>
    </PageFrame>
  );
}
