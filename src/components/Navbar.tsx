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
    <nav className="sticky top-0 z-50 flex w-full items-center justify-between gap-3 border-b border-[#1f2a40]/70 bg-[#07090f]/90 px-4 py-2.5 sm:px-6 sm:py-3 backdrop-blur-xl lg:px-10 xl:px-14">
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
            className="mw-interactive inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#94a3b8] transition hover:bg-[#141b2b] hover:text-[#f8fafc]"
          >
            <Compass className="h-3.5 w-3.5 text-[#38bdf8]" />
            Discover
          </Link>
          <Link
            href="/search?genre=Action"
            className="mw-interactive inline-flex items-center gap-1.5 rounded-full border border-[#1f2a40] bg-[#0d121d] px-3.5 py-2 text-xs font-semibold text-[#f8fafc] transition hover:border-[#38bdf8]/60"
          >
            <Flame className="h-3.5 w-3.5 text-[#38bdf8]" />
            Browse
          </Link>
        </div>

        {loading ? (
          <div className="h-9 w-20 animate-pulse rounded-full bg-[#141b2b]" />
        ) : user ? (
          <Link
            href="/profile"
            className="mw-interactive inline-flex items-center gap-2 rounded-full border border-[#1f2a40] bg-[#0d121d] py-1 pl-1.5 pr-3 text-xs font-semibold text-[#f8fafc] transition hover:border-[#38bdf8]/60 hover:bg-[#141b2b]"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-6 w-6 rounded-full object-cover border border-[#38bdf8]/40"
              />
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#38bdf8]/20 text-[#38bdf8]">
                <UserIcon className="h-3.5 w-3.5" />
              </span>
            )}
            <span className="max-w-[110px] truncate">{displayName}</span>
          </Link>
        ) : (
          <Link
            href="/login"
            className="mw-interactive inline-flex items-center gap-1.5 rounded-full bg-[#38bdf8] px-3.5 py-2 text-xs font-bold text-[#050811] shadow-[0_6px_18px_-6px_rgba(56,189,248,0.6)] transition hover:opacity-90"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign in
          </Link>
        )}
      </div>
    </nav>
  );
}
