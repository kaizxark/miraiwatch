"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Search, User } from "lucide-react";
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
  const isProfile =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup");
  const isWatchPage = pathname.startsWith("/watch/");

  const activeIndex = isHome ? 0 : isSearch ? 1 : isProfile ? 2 : -1;

  const items = [
    {
      href: "/",
      label: "Home",
      active: isHome,
      renderIcon: (active: boolean) => (
        <Home
          className={`h-[17px] w-[17px] transition-all duration-200 ${
            active
              ? "text-[#38bdf8] drop-shadow-[0_0_8px_rgba(56,189,248,0.45)]"
              : "text-[#8899b0] group-hover:text-[#e2e8f0]"
          }`}
          strokeWidth={active ? 2.3 : 1.9}
        />
      ),
    },
    {
      href: "/search",
      label: "Search",
      active: isSearch,
      renderIcon: (active: boolean) => (
        <Search
          className={`h-[17px] w-[17px] transition-all duration-200 ${
            active
              ? "text-[#38bdf8] drop-shadow-[0_0_8px_rgba(56,189,248,0.45)]"
              : "text-[#8899b0] group-hover:text-[#e2e8f0]"
          }`}
          strokeWidth={active ? 2.4 : 1.9}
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
                    ? "ring-[1.5px] ring-[#38bdf8] shadow-[0_0_8px_rgba(56,189,248,0.4)]"
                    : "ring-1 ring-white/25 group-hover:ring-white/50"
                }`}
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#0a0f1a] bg-emerald-400"
              />
            </span>
          );
        }
        if (user && userInitial) {
          return (
            <span
              className={`relative flex h-[18px] w-[18px] items-center justify-center rounded-full text-[10px] font-bold transition-all duration-200 ${
                active
                  ? "bg-[#38bdf8] text-[#050811] shadow-[0_0_10px_rgba(56,189,248,0.4)]"
                  : "bg-[#1a263d] text-[#cbd5e1] ring-1 ring-white/15 group-hover:ring-[#38bdf8]/40"
              }`}
            >
              {userInitial}
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#0a0f1a] bg-emerald-400"
              />
            </span>
          );
        }
        return (
          <User
            className={`h-[17px] w-[17px] transition-all duration-200 ${
              active
                ? "text-[#38bdf8] drop-shadow-[0_0_8px_rgba(56,189,248,0.45)]"
                : "text-[#8899b0] group-hover:text-[#e2e8f0]"
            }`}
            strokeWidth={active ? 2.3 : 1.9}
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
        className="pointer-events-auto relative grid w-[282px] sm:w-[312px] grid-cols-3 items-center rounded-full border border-white/[0.09] bg-[#080c16]/82 p-1.5 shadow-[0_22px_50px_-12px_rgba(0,0,0,0.95),0_4px_16px_-4px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-2xl backdrop-saturate-150"
      >
        {/* Sliding Active Capsule */}
        <span
          aria-hidden="true"
          style={{
            transform:
              activeIndex >= 0
                ? `translate3d(${activeIndex * 100}%, 0, 0)`
                : "translate3d(0, 0, 0) scale(0.95)",
          }}
          className={`pointer-events-none absolute bottom-1.5 left-1.5 top-1.5 w-[calc((100%-0.75rem)/3)] rounded-full border border-[#38bdf8]/35 bg-gradient-to-b from-[#17243b]/95 to-[#0f1727]/95 shadow-[inset_0_1px_0_0_rgba(125,211,252,0.2),0_6px_18px_-6px_rgba(56,189,248,0.35)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            activeIndex >= 0 ? "opacity-100" : "opacity-0"
          }`}
        />

        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={(e) => handleItemClick(e, item.href)}
            aria-current={item.active ? "page" : undefined}
            className="group relative z-10 flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-full px-2 text-[11px] sm:text-xs font-semibold tracking-tight whitespace-nowrap select-none transition-transform duration-150 active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
          >
            {item.renderIcon(item.active)}
            <span
              className={`transition-colors duration-200 ${
                item.active
                  ? "text-[#f8fafc]"
                  : "text-[#8899b0] group-hover:text-[#e2e8f0]"
              }`}
            >
              {item.label}
            </span>
            {item.active && (
              <span
                aria-hidden="true"
                className="absolute bottom-[3px] left-1/2 h-[2px] w-4 -translate-x-1/2 rounded-full bg-[#38bdf8] shadow-[0_0_8px_rgba(56,189,248,0.9)]"
              />
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}
