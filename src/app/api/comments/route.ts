import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function getCommentsEndpoint(): { url: string; token: string } | null {
  const rawUrl = (
    process.env.CF_CACHE_URL ||
    process.env.NEXT_PUBLIC_HLS_PROXY_URL ||
    "https://miraiwatch-hls-proxy.kaizxark.workers.dev"
  ).trim();
  const token = (
    process.env.CF_CACHE_TOKEN ||
    process.env.PROXY_SIGNING_SECRET ||
    ""
  ).trim();
  if (!rawUrl || !token) return null;

  try {
    const origin = new URL(rawUrl).origin;
    return { url: `${origin}/__comments`, token };
  } catch {
    return null;
  }
}

async function resolveOptionalUserId(): Promise<string> {
  try {
    const cookieStore = await cookies();
    const hasSession = cookieStore.getAll().some((c) => c.name.startsWith("sb-"));
    if (!hasSession) return "";

    const supabase = await createClient();
    if (!supabase) return "";
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.id || "";
  } catch {
    return "";
  }
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const animeKey = (sp.get("animeKey") || "").trim();
  if (!animeKey) {
    return NextResponse.json({ error: "Missing animeKey" }, { status: 400 });
  }

  const endpoint = getCommentsEndpoint();
  if (!endpoint) {
    return NextResponse.json(
      {
        comments: [],
        counts: { episode: 0, all: 0 },
        hasMore: false,
        unavailable: true,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const viewerId = await resolveOptionalUserId();
  const forward = new URL(endpoint.url);
  forward.searchParams.set("animeKey", animeKey);
  if (sp.get("episode")) forward.searchParams.set("episode", sp.get("episode") || "");
  if (sp.get("scope")) forward.searchParams.set("scope", sp.get("scope") || "episode");
  if (sp.get("sort")) forward.searchParams.set("sort", sp.get("sort") || "newest");
  if (sp.get("limit")) forward.searchParams.set("limit", sp.get("limit") || "25");
  if (sp.get("offset")) forward.searchParams.set("offset", sp.get("offset") || "0");
  if (viewerId) forward.searchParams.set("viewerId", viewerId);

  try {
    const res = await fetch(forward.toString(), {
      headers: { Authorization: `Bearer ${endpoint.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    const data = await res.json();
    return NextResponse.json(data, {
      status: res.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load comments right now." },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Authentication is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to post or react to comments." },
      { status: 401 }
    );
  }

  const endpoint = getCommentsEndpoint();
  if (!endpoint) {
    return NextResponse.json(
      { error: "Comments storage is not configured." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const action = body?.action === "toggle_like" ? "toggle_like" : "create";
  if (action === "toggle_like") {
    try {
      const res = await fetch(endpoint.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${endpoint.token}`,
        },
        body: JSON.stringify({
          action: "toggle_like",
          commentId: body.commentId,
          userId: user.id,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      });
      const data = await res.json();
      return NextResponse.json(data, { status: res.status });
    } catch {
      return NextResponse.json({ error: "Failed to update like" }, { status: 502 });
    }
  }

  // Resolve public author display name & avatar from profile + OAuth metadata
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, username, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const authorName =
    profile?.display_name ||
    (profile?.username ? `@${profile.username}` : null) ||
    (typeof meta?.full_name === "string" ? meta.full_name : null) ||
    (typeof meta?.name === "string" ? meta.name : null) ||
    user.email?.split("@")[0] ||
    "Anime Fan";

  const authorAvatar =
    profile?.avatar_url ||
    (typeof meta?.avatar_url === "string" ? meta.avatar_url : null) ||
    (typeof meta?.picture === "string" ? meta.picture : null) ||
    null;

  try {
    const res = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${endpoint.token}`,
      },
      body: JSON.stringify({
        action: "create",
        animeKey: body.animeKey,
        animeTitle: body.animeTitle,
        episodeNumber: body.episodeNumber,
        parentId: body.parentId || null,
        body: body.body,
        userId: user.id,
        authorName,
        authorAvatar,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: "Failed to post comment." },
      { status: 502 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const endpoint = getCommentsEndpoint();
  if (!endpoint) {
    return NextResponse.json(
      { error: "Comments storage is not configured." },
      { status: 503 }
    );
  }

  const id = (request.nextUrl.searchParams.get("id") || "").trim();
  if (!id) {
    return NextResponse.json({ error: "Missing comment id" }, { status: 400 });
  }

  try {
    const forward = new URL(endpoint.url);
    forward.searchParams.set("id", id);
    forward.searchParams.set("userId", user.id);

    const res = await fetch(forward.toString(), {
      method: "DELETE",
      headers: { Authorization: `Bearer ${endpoint.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete comment." },
      { status: 502 }
    );
  }
}
