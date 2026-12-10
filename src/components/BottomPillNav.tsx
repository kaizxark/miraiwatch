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

  const isHome = pathname === "/";
  const isSearch = pathname.startsWith("/search");
  const isProfile =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup");

  const items = [
    {
      href: "/",
      label: "Home",
      active: isHome,
      icon: <Home className="h-4 w-4" />,
    },
    {
      href: "/search",
      label: "Search",
      active: isSearch,
      icon: <Search className="h-4 w-4" />,
    },
    {
      href: "/profile",
      label: "Profile",
      active: isProfile,
      icon: avatarUrl ? (
        <img
          src={avatarUrl}
          alt="Profile"
          className={`h-4 w-4 rounded-full object-cover ${
            isProfile ? "ring-1 ring-[#050811]" : "ring-1 ring-[#38bdf8]/50"
          }`}
        />
      ) : (
        <User className="h-4 w-4" />
      ),
    },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 sm:bottom-5 z-50 flex justify-center px-4">
      <nav
        aria-label="Primary bottom navigation"
        className="pointer-events-auto flex items-center gap-1 rounded-full border border-[#1f2a40]/90 bg-[#0d121d]/85 p-1.5 shadow-[0_14px_40px_-8px_rgba(0,0,0,0.85)] backdrop-blur-xl ring-1 ring-white/5"
      >
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? "page" : undefined}
            className={`mw-interactive inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
              item.active
                ? "bg-[#38bdf8] text-[#050811] shadow-[0_4px_16px_-2px_rgba(56,189,248,0.55)]"
                : "text-[#94a3b8] hover:bg-[#141b2b] hover:text-[#f8fafc]"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
