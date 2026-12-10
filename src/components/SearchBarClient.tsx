"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Loader2, X } from "lucide-react";

interface QuickSearchItem {
  id: number;
  title: string;
  image: string;
  episodes: number | null;
  year: number | null;
  format: string | null;
  score: string | null;
}

const searchCache = new Map<string, QuickSearchItem[]>();

async function queryAniList(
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

export default function SearchBarClient({
  initialQuery = "",
  autoFocus = false,
}: {
  initialQuery?: string;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<QuickSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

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
    if (trimmed.length < 2 || trimmed === initialQuery.trim()) {
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = searchCache.get(cacheKey);
    if (cached) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setOpen(true);
      try {
        const items = await queryAniList(trimmed, controller.signal);
        searchCache.set(cacheKey, items);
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
            searchCache.set(cacheKey, fallback);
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
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    inputRef.current?.blur();
    setOpen(false);
    if (query.trim()) {
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    } else {
      router.push("/search");
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-2xl">
      <form onSubmit={handleSubmit} className="relative flex items-center">
        <Search className="pointer-events-none absolute left-4 h-4 w-4 text-[#94a3b8]" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => {
            if (query.trim().length >= 2 && results.length > 0) setOpen(true);
          }}
          onChange={(e) => {
            const nextVal = e.target.value;
            setQuery(nextVal);
            const trimmed = nextVal.trim();
            if (trimmed.length < 2) {
              setResults([]);
              setLoading(false);
              setOpen(false);
            } else {
              const cached = searchCache.get(trimmed.toLowerCase());
              if (cached) {
                setResults(cached);
                setLoading(false);
                setOpen(true);
              }
            }
          }}
          placeholder="Search anime by title, e.g. Frieren, Jujutsu Kaisen..."
          className="h-12 w-full rounded-full border border-[#1f2a40] bg-[#0d121d] pl-11 pr-24 text-sm font-medium text-[#f8fafc] placeholder-[#94a3b8]/60 outline-none transition hover:border-[#38bdf8]/40 focus:border-[#38bdf8] focus:ring-2 focus:ring-[#38bdf8]/20"
        />
        {loading ? (
          <Loader2 className="absolute right-20 h-4 w-4 animate-spin text-[#38bdf8]" />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults([]);
              setOpen(false);
              inputRef.current?.focus();
            }}
            className="absolute right-20 rounded-full p-1 text-[#94a3b8] hover:text-[#f8fafc]"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
        <button
          type="submit"
          className="mw-interactive absolute right-1.5 rounded-full bg-[#38bdf8] px-4 py-2 text-xs font-bold text-[#050811] transition hover:opacity-90"
        >
          Search
        </button>
      </form>

      {open && (loading || results.length > 0) && (
        <div className="mw-pop-in absolute left-0 right-0 top-full mt-2 max-h-96 overflow-y-auto rounded-2xl border border-[#1f2a40] bg-[#0d121d]/95 p-1.5 shadow-2xl backdrop-blur-xl z-40">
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
          ) : (
            results.slice(0, 8).map((item) => (
              <Link
                key={item.id}
                href={`/anime/id-${item.id}`}
                onClick={() => setOpen(false)}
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
  );
}
