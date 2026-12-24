import { useRef } from "react";
import { ChevronLeft, Menu, User } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useSession } from "@/lib/session";

const MENU_ITEMS = [
  ["/", "Home"],
  ["/videos", "Video Library"],
  ["/pdf", "PDF Library"],
  ["/search", "Search"],
  ["/profile", "Profile"],
  ["/profile/bookmarks", "My bookmarks"],
  ["/profile/history", "History"],
  ["/profile/progress", "Learning progress"],
] as const;

export default function Header({ backTo }: { backTo?: string }) {
  const { user } = useSession();
  const details = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const isAdminRoute = location.pathname.startsWith("/admin");
  const isTopLevel =
    location.pathname === "/" ||
    (location.pathname === "/videos" && !location.search) ||
    (location.pathname === "/pdf" && !location.search) ||
    location.pathname === "/profile" ||
    location.pathname === "/login";

  const showBack = Boolean(backTo) || !isTopLevel;

  function handleBack() {
    if (backTo) {
      navigate(backTo);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  }

  const initial = user?.fullName?.trim()?.slice(0, 1).toUpperCase() || "";

  return (
    <header className="nl-glass-bar safe-area-top fixed inset-x-0 top-0 z-50 border-b">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
        <div className="flex items-center">
          {showBack ? (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              className="grid h-11 w-11 -ml-2 place-items-center rounded-xl text-[#F8F4EA] hover:bg-[#141414]"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
          ) : (
            <details
              ref={details}
              className="relative -ml-2"
              onKeyDown={(event) => {
                if (event.key === "Escape" && details.current) {
                  details.current.open = false;
                  details.current.querySelector("summary")?.focus();
                }
              }}
            >
              <summary
                className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-xl text-[#F8F4EA] hover:bg-[#141414]"
                aria-label="Open menu"
              >
                <Menu className="h-6 w-6" aria-hidden="true" />
              </summary>
              <nav
                aria-label="Main menu"
                className="nl-panel absolute top-full left-0 z-50 mt-2 grid w-56 gap-1 shadow-2xl"
              >
                {MENU_ITEMS.map(([path, label]) => (
                  <Link
                    key={path}
                    to={path}
                    className="flex min-h-11 items-center rounded-lg px-3 text-sm text-[#F8F4EA] hover:bg-[#1c1c1c]"
                    onClick={() => {
                      if (details.current) details.current.open = false;
                    }}
                  >
                    {label}
                  </Link>
                ))}
                {user?.status === "administrator" && user.role === "admin" && (
                  <Link
                    to="/admin"
                    className="mt-1 flex min-h-11 items-center rounded-lg border-t border-[#F8F4EA]/10 px-3 pt-1 text-sm font-semibold text-[#F1C66D] hover:bg-[#1c1c1c]"
                    onClick={() => {
                      if (details.current) details.current.open = false;
                    }}
                  >
                    Admin overview
                  </Link>
                )}
              </nav>
            </details>
          )}
        </div>

        <Link
          to={isAdminRoute ? "/admin" : "/"}
          aria-label="NeverLost Japan home"
          className="flex min-w-0 items-center gap-2"
        >
          <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-[#F1C66D]/40">
            <img
              src="/images/logo.png"
              alt=""
              className="absolute inset-0 h-full w-full scale-[1.8] object-cover"
            />
          </span>
          <span className="font-brand truncate text-[14px] font-bold tracking-wider text-[#F8F4EA] sm:text-[17px]">
            NEVERLOST{" "}
            <span className="font-brand-sub text-[#C81028]">JAPAN</span>
          </span>
          {isAdminRoute && (
            <span className="border-l border-[#F8F4EA]/25 pl-2 text-xs font-bold tracking-widest text-[#F1C66D]">
              ADMIN
            </span>
          )}
        </Link>

        <Link
          to={user ? "/profile" : "/login"}
          aria-label={user ? `Profile (${user.fullName})` : "Sign in"}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-[#F1C66D] bg-[#141414] text-sm font-bold text-[#F1C66D] transition hover:bg-[#1c1c1c]"
        >
          {initial || <User className="h-5 w-5" aria-hidden="true" />}
        </Link>
      </div>
    </header>
  );
}
