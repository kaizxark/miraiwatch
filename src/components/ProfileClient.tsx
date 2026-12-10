"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Check,
  History,
  Loader2,
  LogIn,
  LogOut,
  Play,
  Save,
  Sparkles,
  Trash2,
  User as UserIcon,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import { fetchWatchHistory, type HistoryItem } from "@/lib/supabase/history";
import type { WatchlistRow } from "@/lib/supabase/types";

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

export default function ProfileClient() {
  const { user, profile, loading, isConfigured, refreshProfile, signOut } =
    useAuth();

  const [watchlist, setWatchlist] = useState<WatchlistRow[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    fetchWatchHistory(12).then((list) => {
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

    const cleanUsername = username.trim() || null;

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

  const handleRemoveWatchlist = async (animeId: string) => {
    if (!user) return;
    const supabase = createClient();
    if (!supabase) return;

    await supabase
      .from("watchlist")
      .delete()
      .eq("user_id", user.id)
      .eq("anime_id", animeId);
    setWatchlist((prev) => prev.filter((item) => item.anime_id !== animeId));
  };

  const handleRemoveHistory = async (origin: string) => {
    setHistory((prev) => prev.filter((item) => item.origin !== origin));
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

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 lg:px-10">
        <div className="h-44 animate-pulse rounded-3xl border border-[#1f2a40] bg-[#0d121d]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mw-page-enter mx-auto w-full max-w-3xl space-y-8 px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-[#1f2a40] bg-[#0d121d] p-7 sm:p-10 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#1f2a40] bg-[#141b2b] text-[#38bdf8]">
            <UserIcon className="h-7 w-7" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8fafc]">
            Your MiraiWatch Profile
          </h1>
          <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm text-[#94a3b8]">
            Sign in with Google or email to sync your watch history across devices,
            build your watchlist, and get personalised anime picks.
          </p>

          {!isConfigured && (
            <p className="mx-auto mt-4 max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              Supabase env vars are not configured yet. Add{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
              <code className="font-mono">.env.local</code>.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="mw-interactive inline-flex items-center gap-2 rounded-full bg-[#38bdf8] px-6 py-2.5 text-sm font-bold text-[#050811] shadow-[0_8px_24px_-6px_rgba(56,189,248,0.5)] transition hover:opacity-95"
            >
              <LogIn className="h-4 w-4" />
              Sign in
            </Link>
            <Link
              href="/signup"
              className="mw-interactive inline-flex items-center gap-2 rounded-full border border-[#1f2a40] bg-[#141b2b] px-6 py-2.5 text-sm font-semibold text-[#f8fafc] transition hover:border-[#38bdf8]/50"
            >
              <UserPlus className="h-4 w-4 text-[#38bdf8]" />
              Create account
            </Link>
          </div>
        </div>

        {history.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#38bdf8]" />
              <h2 className="text-base font-semibold text-[#f8fafc]">
                Local Watch History
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
              {history.map((item) => (
                <Link
                  key={item.origin}
                  href={`/watch/${encodeURIComponent(item.uid)}?origin=${encodeURIComponent(item.origin)}&slug=${encodeURIComponent(item.slug)}`}
                  className="group overflow-hidden rounded-xl border border-[#1f2a40] bg-[#0d121d] transition hover:border-[#38bdf8]/60"
                >
                  <div className="relative aspect-[16/10] bg-[#141b2b]">
                    {item.poster && (
                      <img
                        src={item.poster}
                        alt={item.animeTitle}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute bottom-2 left-2 rounded-md bg-[#38bdf8] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#050811]">
                      EP {item.episodeNumber}
                    </div>
                  </div>
                  <p className="truncate p-2.5 text-xs font-semibold text-[#f8fafc]">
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

  const avatarUrl =
    profile?.avatar_url ||
    user.user_metadata?.avatar_url ||
    user.user_metadata?.picture ||
    null;

  return (
    <div className="mw-page-enter mx-auto w-full max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
      {/* Header Card */}
      <section className="flex flex-col justify-between gap-5 rounded-3xl border border-[#1f2a40] bg-[#0d121d] p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName || "Profile"}
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover border border-[#38bdf8]/40 shadow-lg"
            />
          ) : (
            <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl border border-[#38bdf8]/30 bg-[#38bdf8]/15 text-2xl font-bold text-[#38bdf8]">
              {(displayName || user.email || "M").charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-xl sm:text-2xl font-bold tracking-tight text-[#f8fafc]">
              {displayName || "Anime Fan"}
            </h1>
            {username && (
              <p className="text-xs font-mono text-[#38bdf8]">@{username}</p>
            )}
            <p className="mt-0.5 truncate text-xs text-[#94a3b8]">
              {user.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="mw-interactive inline-flex items-center justify-center gap-2 rounded-full border border-[#1f2a40] bg-[#141b2b] px-4 py-2.5 text-xs font-semibold text-[#f8fafc] transition hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </section>

      {/* Personalisation Form */}
      <section className="rounded-3xl border border-[#1f2a40] bg-[#0d121d] p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-[#38bdf8]" />
          <div>
            <h2 className="text-lg font-semibold text-[#f8fafc]">
              Personalise Your Experience
            </h2>
            <p className="text-xs text-[#94a3b8]">
              Tune your profile, playback defaults, and favourite genres.
            </p>
          </div>
        </div>

        <form onSubmit={handleSavePreferences} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-display-name"
                className="block text-xs font-semibold text-[#94a3b8]"
              >
                Display Name
              </label>
              <input
                id="profile-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="h-11 w-full rounded-xl border border-[#1f2a40] bg-[#07090f] px-3.5 text-sm text-[#f8fafc] outline-none transition focus:border-[#38bdf8]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-username"
                className="block text-xs font-semibold text-[#94a3b8]"
              >
                Username
              </label>
              <input
                id="profile-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="otaku_handle"
                className="h-11 w-full rounded-xl border border-[#1f2a40] bg-[#07090f] px-3.5 text-sm text-[#f8fafc] outline-none transition focus:border-[#38bdf8]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#94a3b8]">
                Preferred Audio
              </span>
              <div className="inline-flex rounded-full border border-[#1f2a40] bg-[#07090f] p-1">
                {(["sub", "dub"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPreferredAudio(mode)}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase transition ${
                      preferredAudio === mode
                        ? "bg-[#38bdf8] text-[#050811]"
                        : "text-[#94a3b8] hover:text-[#f8fafc]"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#94a3b8]">
                Playback
              </span>
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#f8fafc]">
                <input
                  type="checkbox"
                  checked={autoplayNext}
                  onChange={(e) => setAutoplayNext(e.target.checked)}
                  className="h-4 w-4 rounded border-[#1f2a40] bg-[#07090f] accent-[#38bdf8]"
                />
                Autoplay next episode automatically
              </label>
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-[#94a3b8]">
              Favourite Genres (used for home recommendations)
            </span>
            <div className="flex flex-wrap gap-2">
              {GENRE_OPTIONS.map((genre) => {
                const active = favoriteGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleGenre(genre)}
                    className={`mw-interactive rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-[#38bdf8] bg-[#38bdf8]/20 text-[#38bdf8]"
                        : "border-[#1f2a40] bg-[#07090f] text-[#94a3b8] hover:border-[#38bdf8]/40 hover:text-[#f8fafc]"
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>

          {saveError && (
            <p className="text-xs text-red-400">{saveError}</p>
          )}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="mw-interactive inline-flex items-center gap-2 rounded-full bg-[#38bdf8] px-5 py-2.5 text-xs font-bold text-[#050811] shadow-[0_8px_24px_-6px_rgba(56,189,248,0.5)] transition hover:opacity-95 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : savedNotice ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{savedNotice ? "Saved!" : "Save preferences"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Watchlist */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-[#38bdf8]" />
          <h2 className="text-lg font-semibold text-[#f8fafc]">
            My Watchlist ({watchlist.length})
          </h2>
        </div>

        {watchlist.length === 0 ? (
          <div className="rounded-2xl border border-[#1f2a40] bg-[#0d121d] p-8 text-center text-xs sm:text-sm text-[#94a3b8]">
            Your watchlist is empty. Open any anime and tap{" "}
            <span className="font-semibold text-[#f8fafc]">Add to Watchlist</span>{" "}
            to save it here.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {watchlist.map((item) => (
              <div
                key={item.anime_id}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-[#1f2a40] bg-[#0d121d]"
              >
                <Link
                  href={`/anime/${encodeURIComponent(item.slug)}`}
                  className="relative aspect-[2/3] w-full overflow-hidden bg-[#141b2b]"
                >
                  {item.poster && (
                    <img
                      src={item.poster}
                      alt={item.title}
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                  )}
                </Link>
                <button
                  type="button"
                  onClick={() => handleRemoveWatchlist(item.anime_id)}
                  aria-label={`Remove ${item.title} from watchlist`}
                  className="absolute right-2 top-2 rounded-full border border-[#1f2a40] bg-[#07090f]/85 p-1.5 text-[#94a3b8] opacity-90 transition hover:border-red-500/50 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <Link
                  href={`/anime/${encodeURIComponent(item.slug)}`}
                  className="p-2.5"
                >
                  <p className="truncate text-xs font-semibold text-[#f8fafc] group-hover:text-[#38bdf8]">
                    {item.title}
                  </p>
                  {(item.format || item.score) && (
                    <p className="mt-0.5 truncate text-[11px] text-[#94a3b8]">
                      {[item.format, item.score ? `★ ${item.score}` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Watch History */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-[#38bdf8]" />
          <h2 className="text-lg font-semibold text-[#f8fafc]">
            Synced Watch History ({history.length})
          </h2>
        </div>

        {history.length === 0 ? (
          <div className="rounded-2xl border border-[#1f2a40] bg-[#0d121d] p-8 text-center text-xs sm:text-sm text-[#94a3b8]">
            You haven&apos;t watched any episodes yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {history.map((item) => (
              <div
                key={item.origin}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-[#1f2a40] bg-[#0d121d]"
              >
                <Link
                  href={`/watch/${encodeURIComponent(item.uid)}?origin=${encodeURIComponent(item.origin)}&slug=${encodeURIComponent(item.slug)}`}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-[#141b2b]"
                >
                  {item.poster && (
                    <img
                      src={item.poster}
                      alt={item.animeTitle}
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#07090f] via-black/20 to-transparent" />
                  <div className="absolute bottom-2 left-2 rounded-md bg-[#38bdf8] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#050811]">
                    EP {item.episodeNumber}
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#38bdf8] text-[#050811]">
                      <Play className="h-4 w-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => handleRemoveHistory(item.origin)}
                  aria-label={`Remove ${item.animeTitle} from history`}
                  className="absolute right-2 top-2 rounded-full border border-[#1f2a40] bg-[#07090f]/85 p-1.5 text-[#94a3b8] opacity-90 transition hover:border-red-500/50 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <p className="truncate p-2.5 text-xs font-semibold text-[#f8fafc]">
                  {item.animeTitle}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
