import { NextRequest, NextResponse } from "next/server";
import { getAnimeBySlug } from "@/lib/anime-api";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  try {
    const data = await getAnimeBySlug(slug);
    if (!data.anime) {
      return NextResponse.json({ error: "Anime not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (err) {
    console.error("Anime fetch error:", err);
    return NextResponse.json({ error: "Failed to fetch anime" }, { status: 500 });
  }
}
