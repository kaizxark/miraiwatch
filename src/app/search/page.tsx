import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  searchAniList,
  getAnimeByGenre,
  cleanEnglishTitle,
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

  const rawItems = activeGenre
    ? await getAnimeByGenre(activeGenre)
    : query
      ? await searchAniList(query)
      : [];

  if (auto === "1" && !activeGenre && rawItems.length > 0) {
    redirect(`/anime/id-${rawItems[0].id}`);
  }

  const initialResults: SearchCardItem[] = rawItems.map((m) => ({
    id: m.id,
    title: cleanEnglishTitle(m.title),
    image: m.coverImage.extraLarge || m.coverImage.large,
    episodes: m.episodes,
    year: m.seasonYear,
    format: m.format,
    score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
  }));

  return (
    <Suspense fallback={null}>
      <SearchExperienceClient
        initialQuery={activeGenre ? "" : query}
        initialGenre={activeGenre}
        initialResults={initialResults}
      />
    </Suspense>
  );
}
