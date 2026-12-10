"use client";

import Link from "next/link";
import { Compass, Flame, LogIn, User as UserIcon } from "lucide-react";
import MiraiLogo from "@/components/MiraiLogo";
import InstallPrompt from "@/components/InstallPrompt";
import { useAuth } from "@/components/AuthProvider";

export default function Navbar() {
  const { user, profile, loading } = useAuth();

  const displayName =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Profile";

  const avatarUrl =
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    null;

  return (
    <nav className="sticky top-0 z-50 flex w-full items-center justify-between gap-3 border-b border-white/[0.08] bg-[#080b13]/58 px-4 py-2.5 sm:px-6 sm:py-3 backdrop-blur-2xl backdrop-saturate-180 shadow-[inset_0_-1px_0_rgba(255,255,255,0.04)] lg:px-10 xl:px-14">
      <Link
        href="/"
        aria-label="MiraiWatch home"
        className="flex h-9 sm:h-10 items-center gap-2 shrink-0 group"
      >
        <MiraiLogo className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 transition-transform duration-200 group-hover:scale-105" />
        <span className="font-serif-brand inline-flex items-baseline text-[19px] sm:text-[22px] md:text-[25px] font-semibold leading-none tracking-tight whitespace-nowrap select-none">
          <span className="text-[#f8fafc]">Mirai</span>
          <span className="text-[#38bdf8] italic">Watch</span>
        </span>
      </Link>

      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden md:flex items-center gap-2">
          <InstallPrompt />
          <Link
            href="/"
            className="mw-interactive inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white/65 transition hover:bg-white/[0.08] hover:text-white"
          >
            <Compass className="h-3.5 w-3.5 text-[#7dd3fc]" />
            Discover
          </Link>
          <Link
            href="/search?genre=Action"
            className="mw-interactive apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#f8fafc] transition hover:bg-white/[0.12] hover:border-white/25"
          >
            <Flame className="h-3.5 w-3.5 text-[#7dd3fc]" />
            Browse
          </Link>
        </div>

        {loading ? (
          <div className="h-9 w-20 animate-pulse rounded-full bg-white/[0.08]" />
        ) : user ? (
          <Link
            href="/profile"
            className="mw-interactive apple-glass-pill inline-flex items-center gap-2 rounded-full py-1 pl-1.5 pr-3 text-xs font-semibold text-[#f8fafc] transition hover:bg-white/[0.12] hover:border-white/25"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-6 w-6 rounded-full object-cover ring-1 ring-white/25"
              />
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.14] text-[#f8fafc]">
                <UserIcon className="h-3.5 w-3.5" />
              </span>
            )}
            <span className="max-w-[110px] truncate">{displayName}</span>
          </Link>
        ) : (
          <Link
            href="/login"
            className="mw-interactive apple-glass-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign in
          </Link>
        )}
      </div>
    </nav>
  );
}
