import { FileText, Home, SquarePlay, User } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

const TABS = [
  { key: "home", label: "Home", path: "/", icon: Home },
  { key: "videos", label: "Videos", path: "/videos", icon: SquarePlay },
  { key: "pdf", label: "PDF", path: "/pdf", icon: FileText },
  { key: "profile", label: "Profile", path: "/profile", icon: User },
] as const;

function getActiveTab(pathname: string): (typeof TABS)[number]["key"] | null {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/videos") || pathname.startsWith("/japanese")) return "videos";
  if (pathname.startsWith("/pdf") || pathname.startsWith("/library/pdfs")) return "pdf";
  if (
    pathname.startsWith("/profile") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/register")
  ) {
    return "profile";
  }
  return null;
}

export default function BottomNav() {
  const { pathname } = useLocation();
  const active = getActiveTab(pathname);

  return (
    <nav
      aria-label="Primary navigation"
      className="nl-glass-bar safe-area-bottom fixed inset-x-0 bottom-0 z-50 border-t"
    >
      <div className="mx-auto grid max-w-5xl grid-cols-4 px-2">
        {TABS.map(({ key, label, path, icon: Icon }) => {
          const isCurrent = active === key;
          return (
            <Link
              key={key}
              to={path}
              aria-current={isCurrent ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-xs font-medium transition ${
                isCurrent
                  ? "text-[#FF4D63]"
                  : "text-[#BEBAB5] hover:text-[#F8F4EA]"
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
