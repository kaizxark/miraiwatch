import { NextRequest, NextResponse } from "next/server";

function rewriteM3u8(body: string, baseUrl: URL): string {
  const toProxy = (rawUri: string) => {
    const resolved = new URL(rawUri.trim(), baseUrl).toString();
    return `/api/proxy?url=${encodeURIComponent(resolved)}`;
  };

  return body
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) {
        return line.replace(/URI="([^"]+)"/g, (_m, uri) => {
          return `URI="${toProxy(uri)}"`;
        });
      }
      return toProxy(trimmed);
    })
    .join("\n");
}

export async function GET(req: NextRequest) {
  const target = req.nextUrl.searchParams.get("url");
  if (!target) {
    return NextResponse.json({ error: "Missing url param" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(target);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return NextResponse.json({ error: "Invalid protocol" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Referer: "https://www.animeparadise.moe/",
        Origin: "https://www.animeparadise.moe",
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!upstream.ok) {
      return new NextResponse(`Upstream error: ${upstream.status}`, {
        status: upstream.status,
      });
    }

    const contentType =
      upstream.headers.get("content-type") || "application/octet-stream";
    const isPlaylist =
      contentType.toLowerCase().includes("mpegurl") ||
      parsed.pathname.endsWith(".m3u8") ||
      parsed.pathname === "/m3u8";

    if (isPlaylist) {
      const text = await upstream.text();
      const rewritten = rewriteM3u8(text, parsed);
      return new NextResponse(rewritten, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.apple.mpegurl",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=120",
        },
      });
    }

    const isVtt =
      parsed.pathname.includes("/captions") ||
      parsed.pathname.endsWith(".vtt") ||
      contentType.toLowerCase().includes("vtt");

    const arrayBuffer = await upstream.arrayBuffer();
    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": isVtt ? "text/vtt; charset=utf-8" : contentType,
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (err) {
    console.error("Proxy error:", err);
    return NextResponse.json({ error: "Proxy fetch failed" }, { status: 502 });
  }
}
