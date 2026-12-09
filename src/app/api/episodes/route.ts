import { NextRequest, NextResponse } from "next/server";
import { getEpisodesByTitles } from "@/lib/anime-api";

export async function GET(req: NextRequest) {
  const title = req.nextUrl.searchParams.get("title") || "";
  const romaji = req.nextUrl.searchParams.get("romaji") || "";
  const anilistIdParam = req.nextUrl.searchParams.get("anilistId");
  const yearParam = req.nextUrl.searchParams.get("year");
  const episodesParam = req.nextUrl.searchParams.get("episodes");
  const format = req.nextUrl.searchParams.get("format") || undefined;

  const candidates = [title, romaji].filter((s) => s.trim().length > 0);
  if (candidates.length === 0) {
    return NextResponse.json({ episodes: [], origin: "", slug: "" });
  }

  const anilistId = anilistIdParam ? Number(anilistIdParam) : undefined;
  const year = yearParam ? Number(yearParam) : undefined;
  const expectedEpisodes = episodesParam ? Number(episodesParam) : undefined;

  try {
    const data = await getEpisodesByTitles(candidates, {
      anilistId: anilistId && Number.isFinite(anilistId) ? anilistId : undefined,
      year: year && Number.isFinite(year) ? year : undefined,
      expectedEpisodes:
        expectedEpisodes && Number.isFinite(expectedEpisodes)
          ? expectedEpisodes
          : undefined,
      format,
    });
    if (!data) {
      return NextResponse.json({ episodes: [], origin: "", slug: "" });
    }
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800",
      },
    });
  } catch (err) {
    console.error("Episodes route error:", err);
    return NextResponse.json(
      { episodes: [], origin: "", slug: "", error: "Failed to load episodes" },
      { status: 500 }
    );
  }
}
