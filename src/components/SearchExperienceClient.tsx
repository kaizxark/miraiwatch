"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Search, Sparkles, X } from "lucide-react";
import AnimeCard from "@/components/AnimeCard";

export interface SearchCardItem {
  id: number;
  title: string;
  image: string;
  episodes: number | null;
  year: number | null;
  format: string | null;
  score: string | null;
}

const GENRES = [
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

const clientCache = new Map<string, SearchCardItem[]>();

async function queryAniListDirect(
  params: { q?: string; genre?: string },
  signal: AbortSignal
): Promise<SearchCardItem[]> {
  const isGenre = Boolean(params.genre);
  const query = isGenre
    ? `
      query ($genre: String) {
        Page(page: 1, perPage: 24) {
          media(type: ANIME, genre: $genre, sort: POPULARITY_DESC, isAdult: false) {
            id
            title { english romaji }
            coverImage { extraLarge large }
            episodes
            averageScore
            seasonYear
            format
          }
        }
      }
    `
    : `
      query ($search: String) {
        Page(page: 1, perPage: 24) {
          media(type: ANIME, search: $search, isAdult: false, sort: POPULARITY_DESC) {
            id
            title { english romaji }
            coverImage { extraLarge large }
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
    body: JSON.stringify({
      query,
      variables: isGenre ? { genre: params.genre } : { search: params.q },
    }),
    signal,
  });
  if (!res.ok) throw new Error("AniList request failed");
  const json = await res.json();
  const list = json?.data?.Page?.media ?? [];
  return list.map(
    (m: {
      id: number;
      title: { english?: string | null; romaji: string };
      coverImage: { extraLarge?: string; large: string };
      episodes: number | null;
      averageScore: number | null;
      seasonYear: number | null;
      format: string | null;
    }) => ({
      id: m.id,
      title: (m.title.english || m.title.romaji || "Untitled").trim(),
      image: m.coverImage.extraLarge || m.coverImage.large,
      episodes: m.episodes,
      year: m.seasonYear,
      format: m.format,
      score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
    })
  );
}

export default function SearchExperienceClient({
  initialQuery,
  initialGenre,
  initialResults,
}: {
  initialQuery: string;
  initialGenre: string;
  initialResults: SearchCardItem[];
}) {
  const [inputValue, setInputValue] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [activeGenre, setActiveGenre] = useState(initialGenre);
  const [results, setResults] = useState<SearchCardItem[]>(initialResults);
  const [loading, setLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [syncedPropSig, setSyncedPropSig] = useState(
    `${initialQuery}::${initialGenre}`
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const incomingSig = `${initialQuery}::${initialGenre}`;
  if (incomingSig !== syncedPropSig) {
    setSyncedPropSig(incomingSig);
    setInputValue(initialQuery);
    setActiveQuery(initialQuery);
    setActiveGenre(initialGenre);
    setResults(initialResults);
    setLoading(false);
    setHasError(false);
  }

  // Seed cache with SSR payload so revisiting the initial query is instant
  useEffect(() => {
    if (initialGenre) {
      clientCache.set(`genre:${initialGenre.toLowerCase()}`, initialResults);
    } else if (initialQuery) {
      clientCache.set(`q:${initialQuery.toLowerCase()}`, initialResults);
    }
  }, [initialGenre, initialQuery, initialResults]);

  const executeSearch = useCallback(
    async (opts: { q?: string; genre?: string; syncUrl?: boolean }) => {
      const nextQ = (opts.q ?? "").trim();
      const nextGenre = (opts.genre ?? "").trim();

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      abortRef.current?.abort();

      const reqId = ++requestIdRef.current;
      setHasError(false);

      if (opts.syncUrl !== false) {
        const nextUrl = nextGenre
          ? `/search?genre=${encodeURIComponent(nextGenre)}`
          : nextQ
            ? `/search?q=${encodeURIComponent(nextQ)}`
            : "/search";
        window.history.replaceState(null, "", nextUrl);
      }

      if (!nextQ && !nextGenre) {
        setActiveQuery("");
        setActiveGenre("");
        setResults([]);
        setLoading(false);
        return;
      }

      if (nextGenre) {
        setActiveGenre(nextGenre);
        setActiveQuery("");
      } else {
        setActiveQuery(nextQ);
        setActiveGenre("");
      }

      const cacheKey = nextGenre
        ? `genre:${nextGenre.toLowerCase()}`
        : `q:${nextQ.toLowerCase()}`;
      const cached = clientCache.get(cacheKey);
      if (cached) {
        setResults(cached);
        setLoading(false);
        return;
      }

      // Immediately clear previous results so stale posters never remain on screen
      setResults([]);
      setLoading(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        let items: SearchCardItem[];
        try {
          items = await queryAniListDirect(
            nextGenre ? { genre: nextGenre } : { q: nextQ },
            controller.signal
          );
        } catch (err) {
          if ((err as Error).name === "AbortError") throw err;
          const apiUrl = nextGenre
            ? `/api/search?genre=${encodeURIComponent(nextGenre)}`
            : `/api/search?q=${encodeURIComponent(nextQ)}`;
          const res = await fetch(apiUrl, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!res.ok) throw new Error("API search failed");
          const data = await res.json();
          items = data.results || [];
        }

        if (requestIdRef.current !== reqId) return;
        if (items.length > 0) {
          clientCache.set(cacheKey, items);
        }
        setResults(items);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (requestIdRef.current !== reqId) return;
        setResults([]);
        setHasError(true);
      } finally {
        if (requestIdRef.current === reqId) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!initialQuery && !initialGenre) {
      inputRef.current?.focus();
    }
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [initialQuery, initialGenre]);

  const handleInputChange = (val: string) => {
    setInputValue(val);
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    const trimmed = val.trim();
    if (!trimmed) {
      if (!activeGenre) {
        executeSearch({});
      }
      return;
    }

    if (trimmed.length < 2) return;

    debounceRef.current = setTimeout(() => {
      executeSearch({ q: trimmed });
    }, 240);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    inputRef.current?.blur();
    const trimmed = inputValue.trim();
    if (!trimmed) {
      executeSearch({});
      return;
    }
    executeSearch({ q: trimmed });
  };

  const handleClear = () => {
    setInputValue("");
    executeSearch({});
    inputRef.current?.focus();
  };

  const handleGenreSelect = (genre: string) => {
    setInputValue("");
    if (activeGenre.toLowerCase() === genre.toLowerCase()) {
      executeSearch({});
      return;
    }
    executeSearch({ genre });
  };

  return (
    <div className="mw-page-enter w-full space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14">
      <div className="relative w-full max-w-2xl">
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 h-4 w-4 text-[#94a3b8]" />
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Search anime by title, e.g. Frieren, Jujutsu Kaisen..."
            className="h-12 w-full rounded-full border border-[#1f2a40] bg-[#0d121d] pl-11 pr-28 text-sm font-medium text-[#f8fafc] placeholder-[#94a3b8]/60 outline-none transition hover:border-[#38bdf8]/40 focus:border-[#38bdf8] focus:ring-2 focus:ring-[#38bdf8]/20"
          />
          {loading ? (
            <Loader2 className="absolute right-[88px] h-4 w-4 animate-spin text-[#38bdf8]" />
          ) : inputValue ? (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-[84px] rounded-full p-1.5 text-[#94a3b8] hover:text-[#f8fafc]"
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
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {activeGenre ? (
            <Sparkles className="h-5 w-5 text-[#38bdf8]" />
          ) : (
            <Search className="h-5 w-5 text-[#38bdf8]" />
          )}
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#f8fafc]">
            {activeGenre
              ? `${activeGenre} Anime`
              : activeQuery
                ? `Results for "${activeQuery}"`
                : "Browse Anime"}
          </h1>
        </div>
        {!loading && results.length > 0 && (
          <span className="font-mono text-xs text-[#94a3b8]">
            {results.length} titles
          </span>
        )}
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {GENRES.map((g) => {
          const isCurrent =
            activeGenre && g.toLowerCase() === activeGenre.toLowerCase();
          return (
            <button
              key={g}
              type="button"
              onClick={() => handleGenreSelect(g)}
              className={`mw-interactive shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                isCurrent
                  ? "border-[#38bdf8] bg-[#38bdf8] text-[#050811]"
                  : "border-[#1f2a40] bg-[#0d121d] text-[#94a3b8] hover:border-[#38bdf8]/60 hover:text-[#f8fafc]"
              }`}
            >
              {g}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 animate-pulse">
          {Array.from({ length: 16 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-[2/3] w-full rounded-xl bg-[#141b2b]" />
              <div className="h-3.5 w-3/4 rounded bg-[#141b2b]" />
            </div>
          ))}
        </div>
      ) : hasError ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-8 text-center text-sm text-red-200">
          Search could not reach AniList right now. Please try again in a moment.
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-2xl border border-[#1f2a40] bg-[#0d121d] p-10 sm:p-12 text-center text-sm text-[#94a3b8]">
          {activeQuery
            ? `No anime found matching "${activeQuery}". Try a different English or Romaji title.`
            : "Type at least 2 characters above or pick a genre to browse."}
        </div>
      ) : (
        <div
          key={`${activeGenre}:${activeQuery}`}
          className="mw-reveal-grid grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8"
        >
          {results.map((item) => (
            <AnimeCard
              key={item.id}
              title={item.title}
              image={item.image}
              href={`/anime/id-${item.id}`}
              score={item.score}
              subtitle={
                [
                  item.format,
                  item.episodes ? `${item.episodes} eps` : null,
                  item.year,
                ]
                  .filter(Boolean)
                  .join(" · ") || undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
