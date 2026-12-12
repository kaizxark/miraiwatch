"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  History,
  Loader2,
  LogIn,
  LogOut,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import {
  fetchWatchHistory,
  invalidateWatchHistoryCache,
  type HistoryItem,
} from "@/lib/supabase/history";
import type { WatchlistRow, WatchlistStatus } from "@/lib/supabase/types";

const GENRE_OPTIONS = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Supernatural",
  "Thriller",
];

const STATUS_META: Record<
  WatchlistStatus,
  { label: string; badgeClass: string }
> = {
  watching: {
    label: "Watching",
    badgeClass: "border-white/25 bg-white/[0.13] text-white",
  },
  plan_to_watch: {
    label: "Plan to Watch",
    badgeClass: "border-white/15 bg-white/[0.06] text-white/75",
  },
  completed: {
    label: "Completed",
    badgeClass: "border-emerald-400/35 bg-emerald-400/15 text-emerald-200",
  },
  favorites: {
    label: "Favorites",
    badgeClass: "border-amber-400/35 bg-amber-400/15 text-amber-200",
  },
};

type ProfileTab = "library" | "history" | "preferences";

function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.07H12Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.3-2.56c-.91.61-2.08.98-3.32.98-2.55 0-4.72-1.72-5.49-4.04H3.1v2.63A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#4A90E2"
        d="M6.51 13.95A5.99 5.99 0 0 1 6.2 12c0-.68.12-1.33.31-1.95V7.42H3.1A10 10 0 0 0 2 12c0 1.61.39 3.14 1.1 4.58l3.41-2.63Z"
      />
      <path
        fill="#FBBC05"
        d="M12 6.01c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 3.01 14.7 2 12 2A10 10 0 0 0 3.1 7.42l3.41 2.63c.77-2.32 2.94-4.04 5.49-4.04Z"
      />
    </svg>
  );
}

export default function ProfileClient() {
  const {
    user,
    profile,
    loading,
    isConfigured,
    refreshProfile,
    setWatchlistSaved,
    signOut,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<ProfileTab>("library");
  const [statusFilter, setStatusFilter] = useState<"all" | WatchlistStatus>(
    "all"
  );
  const [watchlist, setWatchlist] = useState<WatchlistRow[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [clearingHistory, setClearingHistory] = useState(false);

  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    fetchWatchHistory(24).then((list) => {
      if (!cancelled) setHistory(list);
    });

    const supabase = createClient();
    if (!supabase || !user) {
      return () => {
        cancelled = true;
      };
    }

    supabase
      .from("watchlist")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }: { data: WatchlistRow[] | null }) => {
        if (!cancelled && data) setWatchlist(data);
      });

    return () => {
      cancelled = true;
    };
  }, [user, loading]);

  const initialDisplayName =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "";

  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [username, setUsername] = useState(profile?.username || "");
  const [preferredAudio, setPreferredAudio] = useState<"sub" | "dub">(
    profile?.preferred_audio || "sub"
  );
  const [autoplayNext, setAutoplayNext] = useState(
    profile?.autoplay_next ?? true
  );
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>(
    profile?.favorite_genres || []
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [syncedProfileKey, setSyncedProfileKey] = useState("");

  const profileKey = `${user?.id || ""}:${profile?.updated_at || ""}`;
  if (user && profileKey !== syncedProfileKey) {
    setSyncedProfileKey(profileKey);
    setDisplayName(initialDisplayName);
    setUsername(profile?.username || "");
    setPreferredAudio(profile?.preferred_audio || "sub");
    setAutoplayNext(profile?.autoplay_next ?? true);
    setFavoriteGenres(profile?.favorite_genres || []);
  }

  const visibleWatchlist = useMemo(() => {
    if (!user) return [];
    if (statusFilter === "all") return watchlist;
    return watchlist.filter((item) => item.status === statusFilter);
  }, [user, watchlist, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<"all" | WatchlistStatus, number> = {
      all: watchlist.length,
      watching: 0,
      plan_to_watch: 0,
      completed: 0,
      favorites: 0,
    };
    watchlist.forEach((item) => {
      if (item.status in counts) {
        counts[item.status] += 1;
      }
    });
    return counts;
  }, [watchlist]);

  const toggleGenre = (genre: string) => {
    setFavoriteGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    setSaveError(null);
    setSavedNotice(false);

    const cleanUsername = username.trim().replace(/^@+/, "") || null;

    const { error } = await supabase.from("profiles").upsert(
      {
        id: user.id,
        display_name: displayName.trim() || null,
        username: cleanUsername,
        preferred_audio: preferredAudio,
        autoplay_next: autoplayNext,
        favorite_genres: favoriteGenres,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    setSaving(false);
    if (error) {
      setSaveError(error.message);
      return;
    }

    await refreshProfile();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleWatchlistStatusChange = async (
    animeId: string,
    nextStatus: WatchlistStatus
  ) => {
    if (!user) return;
    const supabase = createClient();
    if (!supabase) return;

    setUpdatingItemId(animeId);
    setWatchlist((prev) =>
      prev.map((item) =>
        item.anime_id === animeId ? { ...item, status: nextStatus } : item
      )
    );

    await supabase
      .from("watchlist")
      .update({ status: nextStatus })
      .eq("user_id", user.id)
      .eq("anime_id", animeId);
    setUpdatingItemId(null);
  };

  const handleRemoveWatchlist = async (animeId: string) => {
    if (!user) return;
    const supabase = createClient();
    if (!supabase) return;

    setWatchlist((prev) => prev.filter((item) => item.anime_id !== animeId));
    setWatchlistSaved(animeId, false);
    await supabase
      .from("watchlist")
      .delete()
      .eq("user_id", user.id)
      .eq("anime_id", animeId);
  };

  const handleRemoveHistory = async (origin: string) => {
    setHistory((prev) => prev.filter((item) => item.origin !== origin));
    invalidateWatchHistoryCache();
    try {
      const raw = localStorage.getItem("kunai_history");
      if (raw) {
        const parsed: HistoryItem[] = JSON.parse(raw);
        localStorage.setItem(
          "kunai_history",
          JSON.stringify(parsed.filter((item) => item.origin !== origin))
        );
      }
    } catch {
      // ignore storage errors
    }

    if (user) {
      const supabase = createClient();
      if (supabase) {
        await supabase
          .from("watch_history")
          .delete()
          .eq("user_id", user.id)
          .eq("origin", origin);
      }
    }
  };

  const handleClearAllHistory = async () => {
    if (clearingHistory || history.length === 0) return;
    setClearingHistory(true);
    setHistory([]);
    invalidateWatchHistoryCache();
    try {
      localStorage.removeItem("kunai_history");
    } catch {
      // ignore storage errors
    }

    if (user) {
      const supabase = createClient();
      if (supabase) {
        await supabase.from("watch_history").delete().eq("user_id", user.id);
      }
    }
    setClearingHistory(false);
  };

  const handleQuickGoogleSignIn = async () => {
    setGoogleError(null);
    const { url, anonKey, isConfigured: ready } = getSupabaseConfig();
    const supabase = createClient();
    if (!supabase || !ready) {
      setGoogleError("Supabase environment variables are not configured.");
      return;
    }

    setGoogleBusy(true);
    try {
      const settingsRes = await fetch(`${url}/auth/v1/settings`, {
        headers: { apikey: anonKey },
      });
      if (settingsRes.ok) {
        const settings = (await settingsRes.json()) as {
          external?: Record<string, boolean>;
        };
        if (settings.external && settings.external.google === false) {
          setGoogleError(
            "Google sign-in is disabled on Supabase. Use email sign-in below."
          );
          setGoogleBusy(false);
          return;
        }
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/profile`,
          queryParams: { access_type: "offline", prompt: "select_account" },
        },
      });
      if (error) {
        setGoogleError(error.message);
        setGoogleBusy(false);
        return;
      }
      if (data?.url) window.location.assign(data.url);
    } catch {
      setGoogleError("Could not start Google sign-in.");
      setGoogleBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="h-44 animate-pulse rounded-3xl bg-white/[0.05] border border-white/10" />
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="aspect-[2/3] animate-pulse rounded-2xl bg-white/[0.05]"
            />
          ))}
        </div>
      </div>
    );
  }

  /* ──────────────────────────── SIGNED-OUT VIEW ──────────────────────────── */
  if (!user) {
    return (
      <div
        className={`mw-page-enter mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 ${
          history.length === 0
            ? "md:flex md:min-h-[calc(100vh-17rem)] md:flex-col md:justify-center"
            : "space-y-10"
        }`}
      >
        <section className="apple-glass-elevated relative overflow-hidden rounded-3xl p-6 sm:p-8 lg:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#38bdf8]/12 blur-3xl"
          />
          <div className="relative z-10 grid gap-7 lg:grid-cols-[1.2fr_0.85fr] lg:items-center lg:gap-10">
            <div className="space-y-4">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#f8fafc] leading-[1.15]">
                Your personal{" "}
                <span className="whitespace-nowrap font-serif-brand italic text-[#38bdf8]">
                  anime sanctuary
                </span>
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-white/65">
                Sign in to carry your episode progress across devices, organize
                shows by watch status, and tune Home recommendations to your
                favourite genres.
              </p>

              <ul className="space-y-2 pt-1 text-xs sm:text-sm text-white/80">
                <li className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7dd3fc]" />
                  <span>Instant episode resume synced across web &amp; mobile</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7dd3fc]" />
                  <span>Status-tracked Watchlist &amp; Favorites library</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7dd3fc]" />
                  <span>Sub/Dub defaults &amp; genre-tailored Home feed</span>
                </li>
              </ul>
            </div>

            <div className="apple-glass space-y-3 rounded-2xl p-4 sm:p-5">
              {!isConfigured && (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  Supabase env vars missing in{" "}
                  <code className="font-mono">.env.local</code>.
                </p>
              )}
              {googleError && (
                <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {googleError}
                </p>
              )}
              <button
                type="button"
                onClick={handleQuickGoogleSignIn}
                disabled={googleBusy}
                className="mw-interactive apple-glass-pill flex h-11 w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold text-[#f8fafc] transition hover:bg-white/[0.14] disabled:opacity-60"
              >
                {googleBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#7dd3fc]" />
                ) : (
                  <GoogleIcon />
                )}
                <span>Continue with Google</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href="/login"
                  className="mw-interactive apple-glass-cta flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs sm:text-sm font-bold transition hover:opacity-95"
                >
                  <LogIn className="h-4 w-4 shrink-0" />
                  <span>Sign in</span>
                </Link>
                <Link
                  href="/signup"
                  className="mw-interactive apple-glass-pill flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs sm:text-sm font-semibold text-[#f8fafc] transition hover:bg-white/[0.14]"
                >
                  <UserPlus className="h-4 w-4 shrink-0 text-[#7dd3fc]" />
                  <span>Sign up</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {history.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#7dd3fc]" />
                <h2 className="text-base sm:text-lg font-semibold text-[#f8fafc]">
                  Watched on this device
                </h2>
              </div>
              <span className="text-xs text-white/55">
                Sign in to sync these {history.length} shows
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {history.map((item) => (
                <Link
                  key={item.origin}
                  href={`/watch/${encodeURIComponent(item.uid)}?origin=${encodeURIComponent(item.origin)}&slug=${encodeURIComponent(item.slug)}`}
                  className="apple-glass group overflow-hidden rounded-2xl transition hover:border-white/25"
                >
                  <div className="relative aspect-[16/10] bg-white/[0.04]">
                    {item.poster && (
                      <img
                        src={item.poster}
                        alt={item.animeTitle}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#05070c]/90 via-black/15 to-transparent" />
                    <div className="apple-glass-pill absolute bottom-2 left-2 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                      EP {item.episodeNumber}
                    </div>
                  </div>
                  <p className="truncate p-2.5 text-xs font-semibold text-[#f8fafc] group-hover:text-white">
                    {item.animeTitle}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  /* ──────────────────────────── SIGNED-IN VIEW ──────────────────────────── */
  const avatarUrl =
    profile?.avatar_url ||
    user.user_metadata?.avatar_url ||
    user.user_metadata?.picture ||
    null;

  const latestHistory = history[0] || null;
  const heroBackdrop =
    latestHistory?.poster || watchlist[0]?.poster || null;

  const summaryBits = [
    `${history.length} watched`,
    `${watchlist.length} saved`,
    `${preferredAudio.toUpperCase()} audio`,
    favoriteGenres.length > 0
      ? favoriteGenres.slice(0, 2).join(", ")
      : "No genres pinned",
  ];

  return (
    <div className="mw-page-enter mx-auto w-full min-w-0 max-w-6xl space-y-7 px-4 py-6 pb-32 sm:px-6 sm:py-8 sm:pb-24 lg:px-8">
      {/* Atmospheric Liquid Glass Header */}
      <section className="apple-glass-elevated relative overflow-hidden rounded-3xl">
        {heroBackdrop ? (
          <img
            src={heroBackdrop}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-2xl"
          />
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#38bdf8]/12 blur-3xl"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070c]/90 via-[#05070c]/55 to-transparent"
        />

        <div className="relative z-10 flex flex-col justify-between gap-5 p-5 sm:p-7 md:flex-row md:items-end">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName || "Profile"}
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover border border-white/20 shadow-2xl shrink-0"
              />
            ) : (
              <div className="apple-glass-pill flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl text-2xl sm:text-3xl font-bold text-white shadow-2xl">
                {(displayName || user.email || "M").charAt(0).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-[#f8fafc]">
                  {displayName || "Anime Fan"}
                </h1>
                {username && (
                  <span className="apple-glass-pill shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] text-[#7dd3fc]">
                    @{username}
                  </span>
                )}
              </div>

              <p className="truncate text-xs text-white/55">{user.email}</p>

              <p className="pt-0.5 text-xs font-medium text-white/80 leading-relaxed">
                {summaryBits.join(" · ")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="mw-interactive apple-glass-pill inline-flex shrink-0 self-start md:self-auto items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-white/80 transition hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </section>

      {/* Apple Glass Segmented Switcher */}
      <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div
          role="tablist"
          aria-label="Profile sections"
          className="apple-glass-pill grid w-full grid-cols-3 sm:inline-flex sm:w-auto items-center gap-1 rounded-full p-1"
        >
          {(
            [
              { id: "library", label: "Library", icon: Bookmark },
              { id: "history", label: "History", icon: History },
              { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`mw-interactive inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 sm:px-4 text-xs font-semibold transition ${
                  active
                    ? "apple-glass-pill-active text-white"
                    : "text-white/60 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <Link
          href="/search"
          className="hidden sm:inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-white/75 hover:text-white transition"
        >
          <Compass className="h-3.5 w-3.5 text-[#7dd3fc]" />
          Discover anime
        </Link>
      </div>

      {/* ────────────────────── TAB 1: LIBRARY ────────────────────── */}
      {activeTab === "library" && (
        <div className="space-y-9">
          {latestHistory && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[#f8fafc]">
                  Pick up where you left off
                </h2>
                {history.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-white/60 hover:text-white transition"
                  >
                    All {history.length}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div
                className={`grid min-w-0 grid-cols-1 gap-4 ${
                  history.length > 1
                    ? "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
                    : "grid-cols-1"
                }`}
              >
                {/* Primary Resume Glass Card */}
                <div className="apple-glass group relative min-w-0 overflow-hidden rounded-2xl p-4 sm:p-5">
                  {latestHistory.poster && (
                    <img
                      src={latestHistory.poster}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-xl transition duration-500 group-hover:scale-125"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#05070c]/90 via-[#05070c]/70 to-[#05070c]/45"
                  />
                  <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="relative h-40 w-full sm:h-auto sm:aspect-[16/10] sm:w-48 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-white/[0.04]">
                      {latestHistory.poster && (
                        <img
                          src={latestHistory.poster}
                          alt={latestHistory.animeTitle}
                          className="h-full w-full object-cover"
                        />
                      )}
                      <span className="apple-glass-pill absolute bottom-2 left-2 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        EP {latestHistory.episodeNumber}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-3">
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/60">
                          <Clock className="h-3 w-3 text-[#7dd3fc]" />
                          Watched {formatRelativeTime(latestHistory.updatedAt)}
                        </span>
                        <h3 className="mt-1 truncate text-base sm:text-lg font-bold text-[#f8fafc]">
                          {latestHistory.animeTitle}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/watch/${encodeURIComponent(latestHistory.uid)}?origin=${encodeURIComponent(latestHistory.origin)}&slug=${encodeURIComponent(latestHistory.slug)}`}
                          className="mw-interactive apple-glass-cta inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition hover:opacity-95"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Continue EP {latestHistory.episodeNumber}
                        </Link>
                        <Link
                          href={`/anime/${encodeURIComponent(latestHistory.slug)}`}
                          className="mw-interactive apple-glass-pill inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold text-[#f8fafc] transition hover:bg-white/[0.14]"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Next 3 Recent Items */}
                {history.length > 1 && (
                  <div className="apple-glass flex min-w-0 flex-col justify-center gap-2 rounded-2xl p-3.5">
                    {history.slice(1, 4).map((item) => (
                      <Link
                        key={item.origin}
                        href={`/watch/${encodeURIComponent(item.uid)}?origin=${encodeURIComponent(item.origin)}&slug=${encodeURIComponent(item.slug)}`}
                        className="group flex items-center gap-3 rounded-xl bg-white/[0.04] p-2 transition hover:bg-white/[0.1]"
                      >
                        <div className="relative h-11 w-[74px] shrink-0 overflow-hidden rounded-lg bg-white/[0.05]">
                          {item.poster && (
                            <img
                              src={item.poster}
                              alt={item.animeTitle}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#f8fafc] group-hover:text-white">
                            {item.animeTitle}
                          </p>
                          <p className="mt-0.5 text-[11px] font-mono text-white/55">
                            EP {item.episodeNumber} ·{" "}
                            {formatRelativeTime(item.updatedAt)}
                          </p>
                        </div>
                        <Play className="h-3.5 w-3.5 shrink-0 text-white/50 group-hover:text-white" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Watchlist with Status Filters & Custom Glass Dropdown */}
          <section className="min-w-0 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[#f8fafc]">
                Watchlist
              </h2>

              <div className="no-scrollbar flex min-w-0 flex-wrap items-center gap-1.5 pb-1">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "watching", label: "Watching" },
                    { id: "plan_to_watch", label: "Plan to Watch" },
                    { id: "completed", label: "Completed" },
                    { id: "favorites", label: "Favorites" },
                  ] as const
                ).map((chip) => {
                  const active = statusFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setStatusFilter(chip.id)}
                      className={`mw-interactive shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "apple-glass-pill-active text-white"
                          : "apple-glass-pill text-white/60 hover:text-white"
                      }`}
                    >
                      {chip.label}{" "}
                      <span className="ml-1 font-mono text-[11px] opacity-75">
                        {statusCounts[chip.id]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {visibleWatchlist.length === 0 ? (
              <div className="apple-glass rounded-2xl p-8 sm:p-10 text-center space-y-3">
                <p className="text-sm text-white/60">
                  {watchlist.length === 0
                    ? "Your watchlist is empty. Bookmark any series to track it here."
                    : `No titles marked "${statusFilter.replace(/_/g, " ")}" yet.`}
                </p>
                <Link
                  href="/search"
                  className="mw-interactive apple-glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-white hover:bg-white/[0.14]"
                >
                  Browse anime
                </Link>
              </div>
            ) : (
              <div className="grid min-w-0 grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {visibleWatchlist.map((item) => {
                  const meta =
                    STATUS_META[item.status] || STATUS_META.plan_to_watch;
                  return (
                    <div
                      key={item.anime_id}
                      className="apple-glass group relative flex min-w-0 flex-col overflow-hidden rounded-2xl transition hover:border-white/25"
                    >
                      <Link
                        href={`/anime/${encodeURIComponent(item.slug)}`}
                        className="relative aspect-[2/3] w-full overflow-hidden bg-white/[0.04]"
                      >
                        {item.poster && (
                          <img
                            src={item.poster}
                            alt={item.title}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#05070c]/90 via-transparent to-transparent" />
                        {item.score && (
                          <span className="apple-glass-pill absolute left-2 top-2 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                            ★ {item.score}
                          </span>
                        )}
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleRemoveWatchlist(item.anime_id)}
                        aria-label={`Remove ${item.title} from watchlist`}
                        className="apple-glass-pill absolute right-2 top-2 rounded-full p-1.5 text-white/75 transition hover:border-red-400/50 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                        <Link href={`/anime/${encodeURIComponent(item.slug)}`}>
                          <p className="h-8 line-clamp-2 text-xs font-semibold leading-[1.3] text-[#f8fafc] group-hover:text-white">
                            {item.title}
                          </p>
                        </Link>

                        <div className="relative flex items-center">
                          <select
                            aria-label={`Status for ${item.title}`}
                            value={item.status}
                            disabled={updatingItemId === item.anime_id}
                            onChange={(e) => {
                              e.currentTarget.blur();
                              void handleWatchlistStatusChange(
                                item.anime_id,
                                e.target.value as WatchlistStatus
                              );
                            }}
                            className={`w-full cursor-pointer appearance-none rounded-xl border py-1 pl-2.5 pr-7 text-[11px] font-semibold outline-none backdrop-blur-md transition ${meta.badgeClass}`}
                          >
                            <option
                              value="watching"
                              className="bg-[#0b0f18] text-[#f8fafc]"
                            >
                              Watching
                            </option>
                            <option
                              value="plan_to_watch"
                              className="bg-[#0b0f18] text-[#f8fafc]"
                            >
                              Plan to Watch
                            </option>
                            <option
                              value="completed"
                              className="bg-[#0b0f18] text-[#f8fafc]"
                            >
                              Completed
                            </option>
                            <option
                              value="favorites"
                              className="bg-[#0b0f18] text-[#f8fafc]"
                            >
                              Favorites
                            </option>
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 opacity-75" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ────────────────────── TAB 2: HISTORY ────────────────────── */}
      {activeTab === "history" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-semibold text-[#f8fafc]">
              Watch History ({history.length})
            </h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleClearAllHistory}
                disabled={clearingHistory}
                className="mw-interactive apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white/75 transition hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear all
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="apple-glass rounded-2xl p-8 sm:p-10 text-center space-y-3">
              <p className="text-sm text-white/60">
                No episodes recorded yet. Start watching any series to sync your
                progress.
              </p>
              <Link
                href="/"
                className="mw-interactive apple-glass-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold"
              >
                Explore Home
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {history.map((item) => (
                <div
                  key={item.origin}
                  className="apple-glass group flex items-center gap-3 rounded-2xl p-3 transition hover:border-white/25"
                >
                  <Link
                    href={`/watch/${encodeURIComponent(item.uid)}?origin=${encodeURIComponent(item.origin)}&slug=${encodeURIComponent(item.slug)}`}
                    className="relative aspect-[16/10] w-24 sm:w-28 shrink-0 overflow-hidden rounded-xl bg-white/[0.04]"
                  >
                    {item.poster && (
                      <img
                        src={item.poster}
                        alt={item.animeTitle}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition group-hover:opacity-100">
                      <Play className="h-5 w-5 fill-white text-white" />
                    </div>
                  </Link>

                  <div className="min-w-0 flex-1 space-y-1">
                    <Link
                      href={`/watch/${encodeURIComponent(item.uid)}?origin=${encodeURIComponent(item.origin)}&slug=${encodeURIComponent(item.slug)}`}
                      className="block truncate text-sm font-semibold text-[#f8fafc] group-hover:text-white"
                    >
                      {item.animeTitle}
                    </Link>
                    <p className="text-xs font-mono text-[#7dd3fc]">
                      Episode {item.episodeNumber}
                    </p>
                    <p className="text-[11px] text-white/50">
                      {formatRelativeTime(item.updatedAt)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveHistory(item.origin)}
                    aria-label={`Remove ${item.animeTitle} from history`}
                    className="shrink-0 rounded-full p-2 text-white/55 transition hover:bg-red-500/15 hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ────────────────────── TAB 3: PREFERENCES ────────────────────── */}
      {activeTab === "preferences" && (
        <form
          onSubmit={handleSavePreferences}
          className="grid gap-5 lg:grid-cols-2"
        >
          {/* Identity & Playback Card */}
          <div className="apple-glass space-y-5 rounded-2xl p-5 sm:p-6">
            <h2 className="text-base font-semibold text-[#f8fafc]">
              Identity &amp; Playback
            </h2>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-semibold text-white/65"
                >
                  Display Name
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="apple-glass-input h-11 w-full rounded-xl px-3.5 text-sm text-[#f8fafc] placeholder-white/35"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-username"
                  className="block text-xs font-semibold text-white/65"
                >
                  Handle
                </label>
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-3.5 z-10 font-mono text-xs text-white/50">
                    @
                  </span>
                  <input
                    id="profile-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="otaku_handle"
                    className="apple-glass-input h-11 w-full rounded-xl pl-8 pr-3.5 font-mono text-sm text-[#f8fafc] placeholder-white/35"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#f8fafc]">
                    Preferred Audio
                  </p>
                  <p className="text-[11px] text-white/55">
                    Default stream language
                  </p>
                </div>
                <div className="apple-glass-pill inline-flex shrink-0 rounded-full p-1">
                  {(["sub", "dub"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPreferredAudio(mode)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold uppercase transition ${
                        preferredAudio === mode
                          ? "apple-glass-pill-active text-white"
                          : "text-white/55 hover:text-white"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#f8fafc]">
                    Autoplay Next Episode
                  </p>
                  <p className="text-[11px] text-white/55">
                    Seamless queue transition
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoplayNext}
                  aria-label="Toggle autoplay next episode"
                  onClick={() => setAutoplayNext((prev) => !prev)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 ${
                    autoplayNext
                      ? "border-emerald-400/70 bg-emerald-500/85"
                      : "border-white/15 bg-white/[0.08]"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                      autoplayNext ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Taste Tuner Card */}
          <div className="apple-glass space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#7dd3fc]" />
                <h2 className="text-base font-semibold text-[#f8fafc]">
                  Taste Profile
                </h2>
              </div>
              <span className="font-mono text-xs text-[#7dd3fc]">
                {favoriteGenres.length} selected
              </span>
            </div>

            <p className="text-xs leading-relaxed text-white/60">
              Select genres you enjoy most. Your Home feed updates automatically
              with curated picks matching these tastes.
            </p>

            <div className="flex flex-wrap gap-2">
              {GENRE_OPTIONS.map((genre) => {
                const active = favoriteGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleGenre(genre)}
                    className={`mw-interactive inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "apple-glass-pill-active text-white"
                        : "apple-glass-pill text-white/65 hover:text-white"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 text-[#7dd3fc]" />}
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unified Save Bar */}
          <div className="apple-glass lg:col-span-2 flex flex-col gap-3 rounded-2xl px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-white/60">
              {saveError ? (
                <span className="text-red-300">{saveError}</span>
              ) : (
                "Changes sync to your Supabase profile across all devices."
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="mw-interactive apple-glass-cta inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-xs font-bold transition hover:opacity-95 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : savedNotice ? (
                <Check className="h-4 w-4" />
              ) : null}
              <span>{savedNotice ? "Preferences saved" : "Save preferences"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
