import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOST_SUFFIXES = [
  ".animeparadise.moe",
  ".dramahot.top",
  ".drama1.cfd",
  ".zokoanime.video",
];
const ALLOWED_EXACT_HOSTS = new Set([
  "animeparadise.moe",
  "dramahot.top",
  "drama1.cfd",
  "zokoanime.video",
]);

const PROXY_SIGNING_SECRET =
  process.env.PROXY_SIGNING_SECRET || "miraiwatch-hls-proxy-v1";

function signProxyUrl(url: string): string {
  return crypto
    .createHmac("sha256", PROXY_SIGNING_SECRET)
    .update(url)
    .digest("base64url")
    .slice(0, 16);
}

function verifyProxySignature(url: string, sig: string | null): boolean {
  if (!sig) return false;
  const expected = signProxyUrl(url);
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h === "::1" ||
    h.startsWith("fe80:") ||
    h.startsWith("fc") ||
    h.startsWith("fd")
  ) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [, a, b] = ipv4.map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function isAllowedUpstream(url: URL, sig: string | null): boolean {
  const hostname = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password) {
    return false;
  }
  if (isPrivateOrLocalHost(hostname)) {
    return false;
  }
  if (
    ALLOWED_EXACT_HOSTS.has(hostname) ||
    ALLOWED_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return true;
  }
  // Allow child playlist/segment URLs signed by rewriteM3u8 from an allowed manifest.
  return verifyProxySignature(url.toString(), sig);
}

function rewriteM3u8(body: string, baseUrl: URL, ref?: string | null): string {
  const toProxy = (rawUri: string) => {
    const resolved = new URL(rawUri.trim(), baseUrl).toString();
    const refPart = ref ? `&ref=${encodeURIComponent(ref)}` : "";
    const sigPart = `&sig=${encodeURIComponent(signProxyUrl(resolved))}`;
    return `/api/proxy?url=${encodeURIComponent(resolved)}${refPart}${sigPart}`;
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

async function fetchWithRetry(
  url: string,
  headers: Record<string, string>
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(12000),
      });
      if (res.ok || (res.status < 500 && res.status !== 429)) {
        return res;
      }
      if (attempt === 1) return res;
    } catch (err) {
      lastErr = err;
      if (attempt === 1) throw err;
    }
    await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
  }
  throw lastErr;
}

export async function GET(req: NextRequest) {
  const target = req.nextUrl.searchParams.get("url");
  const sig = req.nextUrl.searchParams.get("sig");
  if (!target) {
    return NextResponse.json({ error: "Missing url param" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (!isAllowedUpstream(parsed, sig)) {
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

  const upstreamHeaders: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    Referer: safeRef,
    Origin: safeOrigin,
  };
  const rangeHeader = req.headers.get("range");
  if (rangeHeader) {
    upstreamHeaders["Range"] = rangeHeader;
  }

  try {
    const upstream = await fetchWithRetry(parsed.toString(), upstreamHeaders);

    if (!upstream.ok) {
      return new NextResponse(`Upstream error: ${upstream.status}`, {
        status: upstream.status,
      });
    }

    const finalUrl = (() => {
      try {
        return new URL(upstream.url || parsed.toString());
      } catch {
        return parsed;
      }
    })();

    const contentType =
      upstream.headers.get("content-type") || "application/octet-stream";
    const isPlaylist =
      contentType.toLowerCase().includes("mpegurl") ||
      finalUrl.pathname.endsWith(".m3u8") ||
      finalUrl.pathname === "/m3u8";

    if (isPlaylist) {
      const contentLength = Number(upstream.headers.get("content-length") || 0);
      if (contentLength > 2 * 1024 * 1024) {
        return NextResponse.json({ error: "Playlist is too large" }, { status: 413 });
      }
      const text = await upstream.text();
      const rewritten = rewriteM3u8(text, finalUrl, rawRef ? safeRef : null);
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
      finalUrl.pathname.includes("/captions") ||
      finalUrl.pathname.endsWith(".vtt") ||
      contentType.toLowerCase().includes("vtt");

    const responseHeaders: Record<string, string> = {
      "Content-Type": isVtt ? "text/vtt; charset=utf-8" : contentType,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=86400",
    };
    const contentRange = upstream.headers.get("content-range");
    const acceptRanges = upstream.headers.get("accept-ranges");
    const contentLength = upstream.headers.get("content-length");
    if (contentRange) responseHeaders["Content-Range"] = contentRange;
    if (acceptRanges) responseHeaders["Accept-Ranges"] = acceptRanges;
    if (contentLength) responseHeaders["Content-Length"] = contentLength;

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error("Proxy error:", err);
    return NextResponse.json({ error: "Proxy fetch failed" }, { status: 502 });
  }
}
