import { NextRequest, NextResponse } from "next/server";
import { searchAniList, cleanEnglishTitle } from "@/lib/anime-api";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") || "";
  if (!q.trim()) {
    return NextResponse.json({ results: [] });
  }
  try {
    const items = await searchAniList(q);
    const results = items.map((m) => ({
      id: m.id,
      title: cleanEnglishTitle(m.title),
      romaji: m.title.romaji,
      image: m.coverImage.large || m.coverImage.extraLarge,
      episodes: m.episodes,
      year: m.seasonYear,
      format: m.format,
      score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
    }));
    return NextResponse.json(
      { results },
      {
        headers: {
          "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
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
