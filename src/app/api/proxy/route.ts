import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOST_SUFFIXES = [
  ".animeparadise.moe",
  ".dramahot.top",
  ".zokoanime.video",
];
const ALLOWED_EXACT_HOSTS = new Set([
  "animeparadise.moe",
  "dramahot.top",
  "zokoanime.video",
]);

function isAllowedUpstream(url: URL): boolean {
  const hostname = url.hostname.toLowerCase();
  // Playback manifests, segments, and captions are served from these provider
  // domains. Do not turn this route into a general-purpose open proxy.
  return (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    (ALLOWED_EXACT_HOSTS.has(hostname) ||
      ALLOWED_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix)))
  );
}

function rewriteM3u8(body: string, baseUrl: URL, ref?: string | null): string {
  const toProxy = (rawUri: string) => {
    const resolved = new URL(rawUri.trim(), baseUrl).toString();
    const refPart = ref ? `&ref=${encodeURIComponent(ref)}` : "";
    return `/api/proxy?url=${encodeURIComponent(resolved)}${refPart}`;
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
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (!isAllowedUpstream(parsed)) {
    return NextResponse.json({ error: "Upstream host is not allowed" }, { status: 403 });
  }

  const rawRef = req.nextUrl.searchParams.get("ref");
  let safeRef = "https://www.animeparadise.moe/";
  let safeOrigin = "https://www.animeparadise.moe";
  if (rawRef) {
    try {
      const refUrl = new URL(rawRef);
      if (refUrl.protocol === "https:" || refUrl.protocol === "http:") {
        safeRef = refUrl.toString();
        safeOrigin = refUrl.origin;
      }
    } catch {
      // ignore invalid ref
    }
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Referer: safeRef,
        Origin: safeOrigin,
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
      const contentLength = Number(upstream.headers.get("content-length") || 0);
      if (contentLength > 1024 * 1024) {
        return NextResponse.json({ error: "Playlist is too large" }, { status: 413 });
      }
      const text = await upstream.text();
      const rewritten = rewriteM3u8(text, parsed, rawRef ? safeRef : null);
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

    return new NextResponse(upstream.body, {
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
