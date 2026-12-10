import { NextRequest, NextResponse } from "next/server";
import { getEpisodeStream } from "@/lib/anime-api";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ uid: string }> }
) {
  const { uid } = await context.params;
  const origin = req.nextUrl.searchParams.get("origin") || "";
  const slug = req.nextUrl.searchParams.get("slug") || undefined;
  const ep = req.nextUrl.searchParams.get("ep") || undefined;
  if (!uid || uid.length > 300 || !origin || origin.length > 120) {
    return NextResponse.json(
      { error: "Invalid episode parameters" },
      { status: 400 }
    );
  }
  try {
    const data = await getEpisodeStream(uid, origin, { slug, epNumber: ep });
    if (!data) {
      return NextResponse.json({ error: "Episode not found" }, { status: 404 });
    }
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    console.error("Watch fetch error:", err);
    return NextResponse.json(
      { error: "Failed to resolve stream" },
      { status: 500 }
    );
  }
}
