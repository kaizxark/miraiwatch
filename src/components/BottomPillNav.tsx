"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Download, Home, Search, User } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export default function BottomPillNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile } = useAuth();

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        router.push("/search");
      } else if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        router.push("/search");
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [router]);

  const avatarUrl =
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    null;

  const userInitial = (
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    ""
  )
    .trim()
    .charAt(0)
    .toUpperCase();

  const isHome = pathname === "/";
  const isSearch = pathname.startsWith("/search");
  const isDownloads = pathname.startsWith("/downloads");
  const isProfile =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup");
  const isWatchPage = pathname.startsWith("/watch/");

  const activeIndex = isHome ? 0 : isSearch ? 1 : isDownloads ? 2 : isProfile ? 3 : -1;

  const items = [
    {
      href: "/",
      label: "Home",
      active: isHome,
      renderIcon: (active: boolean) => (
        <Home
          className={`h-[17px] w-[17px] transition-colors duration-200 ${
            active
              ? "text-white drop-shadow-[0_1px_6px_rgba(255,255,255,0.35)]"
              : "text-white/55 group-hover:text-white/85"
          }`}
          strokeWidth={active ? 2.25 : 1.85}
        />
      ),
    },
    {
      href: "/search",
      label: "Search",
      active: isSearch,
      renderIcon: (active: boolean) => (
        <Search
          className={`h-[17px] w-[17px] transition-colors duration-200 ${
            active
              ? "text-white drop-shadow-[0_1px_6px_rgba(255,255,255,0.35)]"
              : "text-white/55 group-hover:text-white/85"
          }`}
          strokeWidth={active ? 2.35 : 1.85}
        />
      ),
    },
    {
      href: "/downloads",
      label: "Downloads",
      active: isDownloads,
      renderIcon: (active: boolean) => (
        <Download
          className={`h-[16px] w-[16px] transition-colors duration-200 ${
            active
              ? "text-white drop-shadow-[0_1px_6px_rgba(255,255,255,0.35)]"
              : "text-white/55 group-hover:text-white/85"
          }`}
          strokeWidth={active ? 2.25 : 1.85}
        />
      ),
    },
    {
      href: "/profile",
      label: "Profile",
      active: isProfile,
      renderIcon: (active: boolean) => {
        if (avatarUrl) {
          return (
            <span className="relative flex h-[18px] w-[18px] items-center justify-center">
              <img
                src={avatarUrl}
                alt="Profile"
                className={`h-[18px] w-[18px] rounded-full object-cover transition-all duration-200 ${
                  active
                    ? "ring-[1.5px] ring-white/80"
                    : "ring-1 ring-white/25 group-hover:ring-white/50"
                }`}
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#0b0f18] bg-emerald-400"
              />
            </span>
          );
        }
        if (user && userInitial) {
          return (
            <span
              className={`relative flex h-[18px] w-[18px] items-center justify-center rounded-full text-[10px] font-bold transition-all duration-200 ${
                active
                  ? "bg-white text-[#05070c]"
                  : "bg-white/15 text-white/80 ring-1 ring-white/20"
              }`}
            >
              {userInitial}
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#0b0f18] bg-emerald-400"
              />
            </span>
          );
        }
        return (
          <User
            className={`h-[17px] w-[17px] transition-colors duration-200 ${
              active
                ? "text-white drop-shadow-[0_1px_6px_rgba(255,255,255,0.35)]"
                : "text-white/55 group-hover:text-white/85"
            }`}
            strokeWidth={active ? 2.25 : 1.85}
          />
        );
      },
    },
  ];

  const handleItemClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (href === "/search" && isSearch) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      const searchInput = document.querySelector<HTMLInputElement>(
        'main input[type="text"]'
      );
      searchInput?.focus();
    }
  };

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-[max(0.85rem,env(safe-area-inset-bottom))] sm:bottom-5 z-50 flex justify-center px-4 transition-opacity duration-300 ${
        isWatchPage ? "opacity-75 hover:opacity-100 focus-within:opacity-100" : "opacity-100"
      }`}
    >
      <nav
        aria-label="Primary bottom navigation"
        className="apple-glass-elevated pointer-events-auto relative grid w-full max-w-[390px] grid-cols-4 items-center rounded-full p-1.5"
      >
        {/* Sliding Liquid Glass Lens */}
        <span
          aria-hidden="true"
          style={{
            transform:
              activeIndex >= 0
              ? `translate3d(${activeIndex * 100}%, 0, 0)`
              : "translate3d(0, 0, 0) scale(0.95)",
          }}
          className={`apple-glass-pill-active pointer-events-none absolute bottom-1.5 left-1.5 top-1.5 w-[calc((100%-0.75rem)/4)] rounded-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            activeIndex >= 0 ? "opacity-100" : "opacity-0"
          }`}
        />

        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={(e) => handleItemClick(e, item.href)}
            aria-current={item.active ? "page" : undefined}
            className="group relative z-10 flex h-11 sm:h-11 flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-full px-1 sm:px-2 text-[9px] sm:text-xs font-semibold tracking-tight whitespace-nowrap select-none transition-transform duration-150 active:scale-[0.95]"
          >
            {item.renderIcon(item.active)}
            <span
              className={`transition-colors duration-200 ${
                item.active
                  ? "text-white"
                  : "text-white/55 group-hover:text-white/85"
              }`}
            >
              {item.label}
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
