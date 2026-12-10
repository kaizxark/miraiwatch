import { redirect } from "next/navigation";
import Link from "next/link";
import { Search, Sparkles } from "lucide-react";
import {
  searchAniList,
  getAnimeByGenre,
  cleanEnglishTitle,
} from "@/lib/anime-api";
import AnimeCard from "@/components/AnimeCard";
import SearchBarClient from "@/components/SearchBarClient";

export const dynamic = "force-dynamic";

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

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; auto?: string; genre?: string }>;
}) {
  const { q = "", auto, genre = "" } = await searchParams;
  const query = q.trim();
  const activeGenre = genre.trim();

  if (activeGenre) {
    const genreResults = await getAnimeByGenre(activeGenre);
    return (
      <div className="mw-page-enter w-full space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14">
        <SearchBarClient />
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-[#38bdf8]" />
          <h1 className="text-xl font-semibold tracking-tight text-[#f8fafc]">
            {activeGenre} Anime
          </h1>
        </div>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {GENRES.map((g) => (
            <Link
              key={g}
              href={`/search?genre=${encodeURIComponent(g)}`}
              className={`mw-interactive shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                g.toLowerCase() === activeGenre.toLowerCase()
                  ? "border-[#38bdf8] bg-[#38bdf8] text-[#050811]"
                  : "border-[#1f2a40] bg-[#0d121d] text-[#94a3b8] hover:text-[#f8fafc]"
              }`}
            >
              {g}
            </Link>
          ))}
        </div>

        <div className="mw-reveal-grid grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {genreResults.map((item) => {
            const displayTitle = cleanEnglishTitle(item.title);
            const score = item.averageScore
              ? (item.averageScore / 10).toFixed(1)
              : null;
            return (
              <AnimeCard
                key={item.id}
                title={displayTitle}
                image={item.coverImage.extraLarge || item.coverImage.large}
                href={`/anime/id-${item.id}`}
                score={score}
                subtitle={
                  [
                    item.format,
                    item.episodes ? `${item.episodes} eps` : null,
                    item.seasonYear,
                  ]
                    .filter(Boolean)
                    .join(" · ") || undefined
                }
              />
            );
          })}
        </div>
      </div>
    );
  }

  const results = query ? await searchAniList(query) : [];

  if (auto === "1" && results.length > 0) {
    redirect(`/anime/id-${results[0].id}`);
  }

  return (
    <div className="mw-page-enter w-full space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14">
      <SearchBarClient initialQuery={query} autoFocus={!query} />

      <div className="flex items-center gap-2.5">
        <Search className="h-5 w-5 text-[#38bdf8]" />
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#f8fafc]">
          {query ? `Results for "${query}"` : "Browse Anime"}
        </h1>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {GENRES.map((g) => (
          <Link
            key={g}
            href={`/search?genre=${encodeURIComponent(g)}`}
            className="mw-interactive shrink-0 rounded-full border border-[#1f2a40] bg-[#0d121d] px-3.5 py-1.5 text-xs font-semibold text-[#94a3b8] transition hover:border-[#38bdf8]/60 hover:text-[#f8fafc]"
          >
            {g}
          </Link>
        ))}
      </div>

      {results.length === 0 ? (
        <div className="rounded-2xl border border-[#1f2a40] bg-[#0d121d] p-10 sm:p-12 text-center text-sm text-[#94a3b8]">
          {query
            ? `No anime found matching "${query}". Try a different English title.`
            : "Use the search bar above or pick a genre to browse."}
        </div>
      ) : (
        <div className="mw-reveal-grid grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {results.map((item) => {
            const displayTitle = cleanEnglishTitle(item.title);
            const score = item.averageScore
              ? (item.averageScore / 10).toFixed(1)
              : null;
            return (
              <AnimeCard
                key={item.id}
                title={displayTitle}
                image={item.coverImage.extraLarge || item.coverImage.large}
                href={`/anime/id-${item.id}`}
                score={score}
                subtitle={
                  [
                    item.format,
                    item.episodes ? `${item.episodes} eps` : null,
                    item.seasonYear,
                  ]
                    .filter(Boolean)
                    .join(" · ") || undefined
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
