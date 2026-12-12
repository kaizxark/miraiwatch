"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, Sparkles, X } from "lucide-react";
import AnimeCard from "@/components/AnimeCard";
import {
  setAnimePreview,
  type CachedAnimePreview,
} from "@/lib/client-anime-cache";

export interface SearchCardItem {
  id: number;
  title: string;
  romaji?: string;
  image: string;
  bannerImage?: string | null;
  description?: string | null;
  genres?: string[];
  episodes: number | null;
  year: number | null;
  format: string | null;
  score: string | null;
}

function toPreview(item: SearchCardItem): CachedAnimePreview {
  return {
    id: item.id,
    title: item.title,
    romaji: item.romaji,
    poster: item.image,
    bannerImage: item.bannerImage,
    description: item.description,
    score: item.score,
    format: item.format,
    episodes: item.episodes,
    seasonYear: item.year,
    genres: item.genres,
  };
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

interface SearchPagePayload {
  results: SearchCardItem[];
  hasNextPage: boolean;
}

interface SearchCacheEntry extends SearchPagePayload {
  page: number;
}

const clientCache = new Map<string, SearchCacheEntry>();

function getSearchCacheKey(q: string, genre: string): string {
  if (genre.trim()) return `genre:${genre.trim().toLowerCase()}`;
  if (q.trim()) return `q:${q.trim().toLowerCase()}`;
  return "trending";
}

async function queryAniListDirect(
  params: { q?: string; genre?: string },
  signal: AbortSignal,
  page: number
): Promise<SearchPagePayload> {
  const sort = params.q
    ? "POPULARITY_DESC"
    : params.genre
      ? "POPULARITY_DESC"
      : "TRENDING_DESC";
  const query = `
    query ($page: Int!, $search: String, $genre: String) {
      Page(page: $page, perPage: 24) {
        pageInfo { hasNextPage }
        media(
          type: ANIME
          search: $search
          genre: $genre
          sort: ${sort}
          isAdult: false
        ) {
          id
          title { english romaji }
          coverImage { extraLarge large }
          bannerImage
          description(asHtml: false)
          episodes
          averageScore
          genres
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
      variables: {
        page,
        search: params.q || null,
        genre: params.genre || null,
      },
    }),
    signal,
  });
  if (!res.ok) throw new Error("AniList request failed");
  const json = await res.json();
  const resultPage = json?.data?.Page;
  if (!resultPage) throw new Error("AniList returned no search page");

  const results = (resultPage.media ?? []).map(
    (m: {
      id: number;
      title: { english?: string | null; romaji: string };
      coverImage: { extraLarge?: string | null; large: string };
      bannerImage?: string | null;
      description?: string | null;
      genres?: string[];
      episodes: number | null;
      averageScore: number | null;
      seasonYear: number | null;
      format: string | null;
    }) => {
      const mapped: SearchCardItem = {
        id: m.id,
        title: (m.title.english || m.title.romaji || "Untitled").trim(),
        romaji: m.title.romaji,
        image: m.coverImage.extraLarge || m.coverImage.large,
        bannerImage: m.bannerImage ?? null,
        description: m.description ?? null,
        genres: m.genres,
        episodes: m.episodes,
        year: m.seasonYear,
        format: m.format,
        score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
      };
      setAnimePreview(toPreview(mapped));
      return mapped;
    }
  );

  return {
    results,
    hasNextPage: Boolean(resultPage.pageInfo?.hasNextPage),
  };
}

async function querySearchPage(
  params: { q?: string; genre?: string },
  signal: AbortSignal,
  page: number
): Promise<SearchPagePayload> {
  try {
    return await queryAniListDirect(params, signal, page);
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;

    const query = new URLSearchParams({ page: String(page) });
    if (params.q) query.set("q", params.q);
    if (params.genre) query.set("genre", params.genre);
    const res = await fetch(`/api/search?${query.toString()}`, { signal });
    if (!res.ok) throw new Error("API search failed");
    const data = await res.json();
    return {
      results: Array.isArray(data.results) ? data.results : [],
      hasNextPage: Boolean(data.hasNextPage),
    };
  }
}

export default function SearchExperienceClient({
  initialQuery = "",
  initialGenre = "",
  initialResults = [],
  initialHasNextPage = false,
  initialError = false,
}: {
  initialQuery?: string;
  initialGenre?: string;
  initialResults?: SearchCardItem[];
  initialHasNextPage?: boolean;
  initialError?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = (searchParams.get("q") ?? initialQuery).trim();
  const urlGenre = (searchParams.get("genre") ?? initialGenre).trim();
  const urlAuto = searchParams.get("auto") === "1";

  const [inputValue, setInputValue] = useState(urlGenre ? "" : urlQuery);
  const [activeQuery, setActiveQuery] = useState(urlGenre ? "" : urlQuery);
  const [activeGenre, setActiveGenre] = useState(urlGenre);
  const [results, setResults] = useState<SearchCardItem[]>(initialResults);
  const [loading, setLoading] = useState(
    initialResults.length === 0 && Boolean(urlQuery || urlGenre) && !initialError
  );
  const [hasError, setHasError] = useState(initialError);
  const [hasNextPage, setHasNextPage] = useState(initialHasNextPage);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeSearchRef = useRef({ q: urlQuery, genre: urlGenre });
  const activeSearchKeyRef = useRef(getSearchCacheKey(urlQuery, urlGenre));
  const currentPageRef = useRef(1);
  const hasNextPageRef = useRef(initialHasNextPage);
  const loadingMoreRef = useRef(false);
  const loadMoreErrorRef = useRef(false);
  const lastHandledSigRef = useRef<string | null>(
    initialResults.length > 0 ? `${urlQuery}::${urlGenre}` : null
  );

  // Seed cache with SSR payload if provided
  useEffect(() => {
    if (initialResults.length === 0) return;
    for (const item of initialResults) {
      setAnimePreview(toPreview(item));
    }
    clientCache.set(getSearchCacheKey(initialQuery, initialGenre), {
      results: initialResults,
      page: 1,
      hasNextPage: initialHasNextPage,
    });
  }, [initialGenre, initialHasNextPage, initialQuery, initialResults]);

  const executeSearch = useCallback(
    async (opts: {
      q?: string;
      genre?: string;
      syncUrl?: boolean;
      autoRedirect?: boolean;
    }) => {
      const nextQ = (opts.q ?? "").trim();
      const nextGenre = (opts.genre ?? "").trim();

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      abortRef.current?.abort();

      const reqId = ++requestIdRef.current;
      setHasError(false);
      setLoadMoreError(false);
      loadMoreErrorRef.current = false;
      loadingMoreRef.current = false;
      setLoadingMore(false);
      hasNextPageRef.current = false;
      setHasNextPage(false);
      currentPageRef.current = 0;

      const sig = nextGenre ? `::${nextGenre}` : `${nextQ}::`;
      lastHandledSigRef.current = sig;
      const cacheKey = getSearchCacheKey(nextQ, nextGenre);
      activeSearchRef.current = { q: nextQ, genre: nextGenre };
      activeSearchKeyRef.current = cacheKey;

      if (opts.syncUrl !== false) {
        const nextUrl = nextGenre
          ? `/search?genre=${encodeURIComponent(nextGenre)}`
          : nextQ
            ? `/search?q=${encodeURIComponent(nextQ)}`
            : "/search";
        window.history.replaceState(null, "", nextUrl);
      }

      if (nextGenre) {
        setActiveGenre(nextGenre);
        setActiveQuery("");
      } else {
        setActiveQuery(nextQ);
        setActiveGenre("");
      }

      const cached = clientCache.get(cacheKey);
      if (cached) {
        if (opts.autoRedirect && cached.results.length > 0) {
          router.replace(`/anime/id-${cached.results[0].id}`);
          return;
        }
        setResults(cached.results);
        currentPageRef.current = cached.page;
        hasNextPageRef.current = cached.hasNextPage;
        setHasNextPage(cached.hasNextPage);
        setLoading(false);
        return;
      }

      // Immediately clear previous results so stale posters never remain on screen
      setResults([]);
      setLoading(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const pageData = await querySearchPage(
          { q: nextQ, genre: nextGenre },
          controller.signal,
          1
        );

        if (requestIdRef.current !== reqId) return;
        clientCache.set(cacheKey, {
          ...pageData,
          page: 1,
        });
        currentPageRef.current = 1;
        hasNextPageRef.current = pageData.hasNextPage;
        setHasNextPage(pageData.hasNextPage);

        if (opts.autoRedirect && pageData.results.length > 0) {
          router.replace(`/anime/id-${pageData.results[0].id}`);
          return;
        }
        setResults(pageData.results);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (requestIdRef.current !== reqId) return;
        setResults([]);
        hasNextPageRef.current = false;
        setHasNextPage(false);
        setHasError(true);
      } finally {
        if (requestIdRef.current === reqId) {
          setLoading(false);
        }
      }
    },
    [router]
  );

  const loadMore = useCallback(async () => {
    if (
      !hasNextPageRef.current ||
      loadingMoreRef.current ||
      loadMoreErrorRef.current
    ) {
      return;
    }

    const reqId = requestIdRef.current;
    const cacheKey = activeSearchKeyRef.current;
    const params = activeSearchRef.current;
    const nextPage = currentPageRef.current + 1;
    const controller = new AbortController();
    abortRef.current = controller;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);

    try {
      const pageData = await querySearchPage(params, controller.signal, nextPage);
      if (
        requestIdRef.current !== reqId ||
        activeSearchKeyRef.current !== cacheKey
      ) {
        return;
      }

      currentPageRef.current = nextPage;
      hasNextPageRef.current = pageData.hasNextPage;
      setHasNextPage(pageData.hasNextPage);
      setResults((previous) => {
        const seen = new Set(previous.map((item) => item.id));
        const nextItems = pageData.results.filter((item) => !seen.has(item.id));
        const merged = [...previous, ...nextItems];
        clientCache.set(cacheKey, {
          results: merged,
          page: nextPage,
          hasNextPage: pageData.hasNextPage,
        });
        return merged;
      });
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      if (requestIdRef.current !== reqId) return;
      loadMoreErrorRef.current = true;
      setLoadMoreError(true);
    } finally {
      if (requestIdRef.current === reqId) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (
      !sentinel ||
      !hasNextPage ||
      loading ||
      loadingMore ||
      loadMoreError ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void loadMore();
      },
      { rootMargin: "500px 0px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, loadMore, loading, loadingMore, loadMoreError, results.length]);

  // Sync with external URL changes (e.g. Navbar Browse link, Home genre pills, browser back/forward)
  useEffect(() => {
    const incomingSig = urlGenre ? `::${urlGenre}` : `${urlQuery}::`;
    if (incomingSig === lastHandledSigRef.current) return;
    setInputValue(urlGenre ? "" : urlQuery);
    void executeSearch({
      q: urlGenre ? "" : urlQuery,
      genre: urlGenre,
      syncUrl: false,
      autoRedirect: urlAuto && !urlGenre,
    });
  }, [urlQuery, urlGenre, urlAuto, executeSearch]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleInputChange = (val: string) => {
    setInputValue(val);
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    const trimmed = val.trim();
    if (!trimmed) {
      if (!activeGenre) {
        void executeSearch({});
      }
      return;
    }

    debounceRef.current = setTimeout(() => {
      void executeSearch({ q: trimmed });
    }, 240);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    inputRef.current?.blur();
    const trimmed = inputValue.trim();
    if (!trimmed) {
      void executeSearch({});
      return;
    }
    void executeSearch({ q: trimmed });
  };

  const handleClear = () => {
    setInputValue("");
    void executeSearch({});
    inputRef.current?.focus();
  };

  const handleGenreSelect = (genre: string) => {
    setInputValue("");
    if (activeGenre.toLowerCase() === genre.toLowerCase()) {
      void executeSearch({});
      return;
    }
    void executeSearch({ genre });
  };

  return (
    <div className="mw-page-enter w-full space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14">
      <div className="relative w-full max-w-2xl">
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 z-10 h-4 w-4 text-white/55" />
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Search anime by title, e.g. Frieren, Jujutsu Kaisen..."
            className="apple-glass-input h-12 w-full rounded-full pl-11 pr-28 text-sm font-medium text-[#f8fafc] placeholder-white/40"
          />
          {loading ? (
            <Loader2 className="absolute right-[88px] z-10 h-4 w-4 animate-spin text-[#7dd3fc]" />
          ) : inputValue ? (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-[84px] z-10 rounded-full p-1.5 text-white/55 hover:text-white"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="submit"
            className="mw-interactive apple-glass-cta absolute right-1.5 z-10 rounded-full px-4 py-2 text-xs font-bold transition"
          >
            Search
          </button>
        </form>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {activeGenre ? (
            <Sparkles className="h-5 w-5 text-[#7dd3fc]" />
          ) : (
            <Search className="h-5 w-5 text-[#7dd3fc]" />
          )}
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#f8fafc]">
            {activeGenre
              ? `${activeGenre} Anime`
              : activeQuery
                ? `Results for "${activeQuery}"`
                : "Trending Anime"}
          </h1>
        </div>
        {!loading && results.length > 0 && (
          <span className="font-mono text-xs text-white/55">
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
              className={`mw-interactive shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                isCurrent
                  ? "apple-glass-pill-active text-white"
                  : "apple-glass-pill text-white/65 hover:bg-white/[0.12] hover:text-white"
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
              <div className="aspect-[2/3] w-full rounded-2xl bg-white/[0.06]" />
              <div className="h-3.5 w-3/4 rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
      ) : hasError ? (
        <div className="apple-glass rounded-2xl border-red-500/30 p-8 text-center text-sm text-red-200">
          Search could not reach AniList right now. Please try again in a moment.
        </div>
      ) : results.length === 0 ? (
        <div className="apple-glass rounded-2xl p-10 sm:p-12 text-center text-sm text-white/60">
          {activeQuery
            ? `No anime found matching "${activeQuery}". Try a different English or Romaji title.`
            : "No anime are available right now. Try a genre or search for a title."}
        </div>
      ) : (
        <>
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
                preview={toPreview(item)}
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

          <div ref={sentinelRef} className="flex min-h-12 justify-center py-5">
            {loadingMore ? (
              <span role="status" className="inline-flex items-center gap-2 text-xs text-white/55">
                <Loader2 className="h-4 w-4 animate-spin text-[#7dd3fc]" />
                Loading more anime
              </span>
            ) : loadMoreError ? (
              <button
                type="button"
                onClick={() => {
                  loadMoreErrorRef.current = false;
                  setLoadMoreError(false);
                  void loadMore();
                }}
                className="apple-glass-pill rounded-full px-4 py-2 text-xs font-semibold text-white/75 transition hover:text-white"
              >
                Couldn&apos;t load more. Try again
              </button>
            ) : hasNextPage ? (
              <span className="sr-only">More anime load as you scroll.</span>
            ) : (
              <span className="text-xs text-white/40">You&apos;re all caught up</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
