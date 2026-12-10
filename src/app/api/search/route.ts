import { NextRequest, NextResponse } from "next/server";
import {
  searchAniList,
  getAnimeByGenre,
  cleanEnglishTitle,
} from "@/lib/anime-api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const genre = req.nextUrl.searchParams.get("genre")?.trim() || "";

  if (!q && !genre) {
    return NextResponse.json({ results: [] });
  }

  try {
    const items = genre ? await getAnimeByGenre(genre) : await searchAniList(q);
    const results = items.map((m) => ({
      id: m.id,
      title: cleanEnglishTitle(m.title),
      romaji: m.title.romaji,
      image: m.coverImage.extraLarge || m.coverImage.large,
      episodes: m.episodes,
      year: m.seasonYear,
      format: m.format,
      score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
    }));
    return NextResponse.json(
      { results },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    console.error("Search error:", err);
    return NextResponse.json(
      { results: [], error: "Search failed" },
      { status: 500 }
    );
  }
}
