import { NextRequest, NextResponse } from "next/server";
import {
  cleanEnglishTitle,
  cleanSynopsis,
  getSearchAnimePage,
} from "@/lib/anime-api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const genre = req.nextUrl.searchParams.get("genre")?.trim() || "";
  const rawPage = Number.parseInt(req.nextUrl.searchParams.get("page") || "1", 10);
  const page = Number.isFinite(rawPage) ? Math.max(1, Math.min(100, rawPage)) : 1;

  try {
    const resultPage = await getSearchAnimePage({ q, genre, page });
    const results = resultPage.items.map((item) => ({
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

    return NextResponse.json(
      { results, hasNextPage: resultPage.hasNextPage, page },
      {
        headers: {
          "Cache-Control":
            results.length > 0
              ? "public, s-maxage=900, stale-while-revalidate=3600"
              : "no-store",
        },
      }
    );
  } catch (err) {
    console.error("Search error:", err);
    return NextResponse.json(
      { results: [], hasNextPage: false, page, error: "Search failed" },
      { status: 500 }
    );
  }
}
