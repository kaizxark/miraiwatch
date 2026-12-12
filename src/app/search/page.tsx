import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  cleanEnglishTitle,
  cleanSynopsis,
  getSearchAnimePage,
} from "@/lib/anime-api";
import SearchExperienceClient, {
  type SearchCardItem,
} from "@/components/SearchExperienceClient";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; auto?: string; genre?: string }>;
}) {
  const { q = "", auto, genre = "" } = await searchParams;
  const query = q.trim();
  const activeGenre = genre.trim();

  let pageData: Awaited<ReturnType<typeof getSearchAnimePage>>;
  let initialError = false;
  try {
    pageData = await getSearchAnimePage({ q: query, genre: activeGenre, page: 1 });
  } catch {
    pageData = { items: [], hasNextPage: false };
    initialError = true;
  }

  if (auto === "1" && !activeGenre && pageData.items.length > 0) {
    redirect(`/anime/id-${pageData.items[0].id}`);
  }

  const initialResults: SearchCardItem[] = pageData.items.map((item) => ({
    id: item.id,
    title: cleanEnglishTitle(item.title),
    romaji: item.title.romaji,
    image: item.coverImage.extraLarge || item.coverImage.large,
    bannerImage: item.bannerImage,
    description: cleanSynopsis(item.description),
    genres: item.genres,
    episodes: item.episodes,
    year: item.seasonYear,
    format: item.format,
    score: item.averageScore ? (item.averageScore / 10).toFixed(1) : null,
  }));

  return (
    <Suspense fallback={null}>
      <SearchExperienceClient
        initialQuery={activeGenre ? "" : query}
        initialGenre={activeGenre}
        initialResults={initialResults}
        initialHasNextPage={pageData.hasNextPage}
        initialError={initialError}
      />
    </Suspense>
  );
}
