"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Loader2, X, Compass, Flame } from "lucide-react";
import MiraiLogo from "@/components/MiraiLogo";
import InstallPrompt from "@/components/InstallPrompt";

interface QuickSearchItem {
  id: number;
  title: string;
  image: string;
  episodes: number | null;
  year: number | null;
  format: string | null;
  score: string | null;
}

const clientSearchCache = new Map<string, QuickSearchItem[]>();

async function queryAniListDirect(
  q: string,
  signal: AbortSignal
): Promise<QuickSearchItem[]> {
  const query = `
    query ($search: String) {
      Page(page: 1, perPage: 8) {
        media(type: ANIME, search: $search, isAdult: false, sort: POPULARITY_DESC) {
          id
          title { english romaji }
          coverImage { large }
          episodes
          averageScore
          seasonYear
          format
        }
      }
    }
  `;

  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables: { search: q } }),
    signal,
  });
  if (!res.ok) throw new Error("AniList search failed");
  const json = await res.json();
  const list = json?.data?.Page?.media ?? [];
  return list.map(
    (m: {
      id: number;
      title: { english?: string | null; romaji: string };
      coverImage: { large: string };
      episodes: number | null;
      averageScore: number | null;
      seasonYear: number | null;
      format: string | null;
    }) => ({
      id: m.id,
      title: (m.title.english || m.title.romaji || "Untitled").trim(),
      image: m.coverImage.large,
      episodes: m.episodes,
      year: m.seasonYear,
      format: m.format,
      score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
    })
  );
}

export default function Navbar() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<QuickSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setOpen(false);
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = clientSearchCache.get(cacheKey);
    if (cached) {
      setResults(cached);
      setLoading(false);
      setOpen(true);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setOpen(true);

    const timer = setTimeout(async () => {
      try {
        const items = await queryAniListDirect(trimmed, controller.signal);
        clientSearchCache.set(cacheKey, items);
        setResults(items);
        setOpen(true);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          try {
            const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
              signal: controller.signal,
            });
            const data = await res.json();
            const fallback: QuickSearchItem[] = data.results || [];
            clientSearchCache.set(cacheKey, fallback);
            setResults(fallback);
          } catch {
            setResults([]);
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    inputRef.current?.blur();
    setOpen(false);
    if (results.length > 0) {
      router.push(`/anime/id-${results[0].id}`);
    } else if (query.trim()) {
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <nav className="sticky top-0 z-50 flex w-full items-center justify-between gap-2.5 sm:gap-4 border-b border-[#1f2a40]/70 bg-[#07090f]/90 px-4 py-2.5 sm:px-6 sm:py-3 backdrop-blur-xl lg:px-10 xl:px-14">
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

      <div ref={containerRef} className="relative min-w-0 flex-1 max-w-[520px]">
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3.5 sm:left-4 h-4 w-4 text-[#94a3b8]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => {
              if (query.trim().length >= 2) setOpen(true);
            }}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search anime..."
            className="h-9 sm:h-11 w-full min-w-0 rounded-full border border-[#f8fafc]/15 bg-[#0d121d] pl-9 sm:pl-11 pr-9 sm:pr-14 text-xs sm:text-sm font-medium text-[#f8fafc] placeholder-[#94a3b8]/60 outline-none transition hover:border-[#38bdf8]/40 focus:border-[#38bdf8] focus:ring-2 focus:ring-[#38bdf8]/20"
          />
          {loading ? (
            <Loader2 className="absolute right-3 sm:right-4 h-4 w-4 animate-spin text-[#38bdf8]" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setResults([]);
                setOpen(false);
              }}
              className="absolute right-2.5 sm:right-3.5 rounded-full p-1 text-[#94a3b8] hover:text-[#f8fafc]"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-3.5 hidden sm:inline-flex items-center rounded-md border border-[#1f2a40] bg-[#141b2b] px-1.5 py-0.5 font-mono text-[10px] text-[#94a3b8]">
              ⌘K
            </kbd>
          )}
        </form>

        {open && (loading || results.length > 0 || query.trim().length >= 2) && (
          <div className="mw-pop-in fixed left-3 right-3 top-14 sm:absolute sm:left-0 sm:right-0 sm:top-full sm:mt-2 max-h-[70vh] sm:max-h-96 overflow-y-auto rounded-2xl border border-[#1f2a40] bg-[#0d121d]/95 p-1.5 shadow-2xl backdrop-blur-xl z-50">
            {loading && results.length === 0 ? (
              <div className="space-y-1.5 p-1.5 animate-pulse">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3 rounded-xl p-1.5">
                    <div className="h-14 w-10 rounded-lg bg-[#141b2b] shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-2/3 rounded bg-[#141b2b]" />
                      <div className="h-3 w-1/3 rounded bg-[#141b2b]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : results.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#94a3b8]">
                No matches for &ldquo;{query.trim()}&rdquo;. Press Enter to search all.
              </div>
            ) : (
              results.slice(0, 8).map((item) => (
                <Link
                  key={item.id}
                  href={`/anime/id-${item.id}`}
                  onClick={() => {
                    setOpen(false);
                    inputRef.current?.blur();
                  }}
                  className="mw-interactive flex items-center gap-3 rounded-xl p-2 transition hover:bg-[#141b2b]"
                >
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.title}
                      className="h-14 w-10 rounded-lg object-cover shrink-0 bg-[#141b2b] border border-[#1f2a40]"
                    />
                  ) : (
                    <div className="h-14 w-10 rounded-lg bg-[#141b2b] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#f8fafc]">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-[#94a3b8]">
                      {item.format || "Anime"}
                      {item.episodes ? ` · ${item.episodes} eps` : ""}
                      {item.year ? ` · ${item.year}` : ""}
                      {item.score ? ` · ★ ${item.score}` : ""}
                    </p>
                  </div>
                </Link>
              ))
            )}
          </div>
        )}
      </div>

      <div className="hidden md:flex items-center gap-2 shrink-0">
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
    </nav>
  );
}
