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

const textEncoder = new TextEncoder();

function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const [da, db] = await Promise.all([
    crypto.subtle.digest("SHA-256", textEncoder.encode(a)),
    crypto.subtle.digest("SHA-256", textEncoder.encode(b)),
  ]);
  const ba = new Uint8Array(da);
  const bb = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0 && a.length === b.length;
}

async function signProxyUrl(url, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(url)
  );
  return toBase64Url(new Uint8Array(sigBuf)).slice(0, 16);
}

async function verifyProxySignature(url, sig, secret) {
  if (!sig) return false;
  const expected = await signProxyUrl(url, secret);
  return constantTimeEqual(sig, expected);
}

function isPrivateOrLocalHost(hostname) {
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

async function isAllowedUpstream(url, sig, secret) {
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
  return verifyProxySignature(url.toString(), sig, secret);
}

async function rewriteM3u8(body, baseUrl, workerOrigin, ref, secret) {
  const lines = body.split("\n");
  const out = [];
  const toProxy = async (rawUri) => {
    const resolved = new URL(rawUri.trim(), baseUrl).toString();
    const sig = await signProxyUrl(resolved, secret);
    const params = new URLSearchParams({ url: resolved, sig });
    if (ref) params.set("ref", ref);
    return `${workerOrigin}/?${params.toString()}`;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      out.push(line);
      continue;
    }
    if (trimmed.startsWith("#")) {
      const matches = [...line.matchAll(/URI="([^"]+)"/g)];
      if (matches.length === 0) {
        out.push(line);
        continue;
      }
      let updated = line;
      for (const m of matches) {
        const proxied = await toProxy(m[1]);
        updated = updated.replace(m[0], `URI="${proxied}"`);
      }
      out.push(updated);
    } else {
      out.push(await toProxy(trimmed));
    }
  }
  return out.join("\n");
}

async function handleKvCache(request, reqUrl, env, ctx, secret) {
  if (!env.CACHE_KV) {
    return Response.json({ error: "KV not configured" }, { status: 503 });
  }
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!(await constantTimeEqual(token, secret))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (request.method === "GET") {
    const key = reqUrl.searchParams.get("key") || "";
    if (!key || key.length > 512) {
      return Response.json({ error: "Invalid key" }, { status: 400 });
    }
    const val = await env.CACHE_KV.get(key);
    if (val === null) {
      return Response.json({ result: null }, { status: 404 });
    }
    return new Response(val, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (request.method === "POST") {
    const body = await request.json();
    const key = typeof body?.key === "string" ? body.key : "";
    const ttlSeconds = Math.max(60, Math.min(86400, Number(body?.ttl) || 300));
    if (!key || key.length > 512 || body?.value === undefined) {
      return Response.json({ error: "Invalid payload" }, { status: 400 });
    }
    const serialized = JSON.stringify(body.value);
    ctx.waitUntil(
      env.CACHE_KV.put(key, serialized, { expirationTtl: ttlSeconds }).catch(
        (err) => {
          console.error(
            JSON.stringify({ event: "kv_put_error", key, message: String(err) })
          );
        }
      )
    );
    return Response.json({ ok: true });
  }

  return new Response("Method Not Allowed", { status: 405 });
}

const worker = {
  async fetch(request, env, ctx) {
    const reqUrl = new URL(request.url);
    const secret = env.PROXY_SIGNING_SECRET || "miraiwatch-hls-proxy-v1";

    if (reqUrl.pathname === "/__cache") {
      return handleKvCache(request, reqUrl, env, ctx, secret);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Range, Content-Type",
        },
      });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const target = reqUrl.searchParams.get("url");
    const sig = reqUrl.searchParams.get("sig");
    if (!target) {
      return Response.json({ error: "Missing url param" }, { status: 400 });
    }

    let parsed;
    try {
      parsed = new URL(target);
    } catch {
      return Response.json({ error: "Invalid url" }, { status: 400 });
    }

    if (!(await isAllowedUpstream(parsed, sig, secret))) {
      return Response.json(
        { error: "Upstream host is not allowed" },
        { status: 403 }
      );
    }

    const rawRef = reqUrl.searchParams.get("ref");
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

    const upstreamHeaders = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      Referer: safeRef,
      Origin: safeOrigin,
    };
    const rangeHeader = request.headers.get("range");
    if (rangeHeader) upstreamHeaders["Range"] = rangeHeader;

    const looksPlaylist =
      parsed.pathname.endsWith(".m3u8") || parsed.pathname === "/m3u8";

    try {
      const upstream = await fetch(parsed.toString(), {
        method: request.method,
        headers: upstreamHeaders,
        cf: {
          cacheEverything: true,
          cacheTtl: looksPlaylist ? 120 : 86400,
        },
      });

      if (!upstream.ok) {
        return new Response(`Upstream error: ${upstream.status}`, {
          status: upstream.status,
          headers: { "Access-Control-Allow-Origin": "*" },
        });
      }

      const finalUrl = new URL(upstream.url || parsed.toString());
      const contentType =
        upstream.headers.get("content-type") || "application/octet-stream";
      const isPlaylist =
        contentType.toLowerCase().includes("mpegurl") ||
        finalUrl.pathname.endsWith(".m3u8") ||
        finalUrl.pathname === "/m3u8";

      if (isPlaylist) {
        const contentLength = Number(
          upstream.headers.get("content-length") || 0
        );
        if (contentLength > 2 * 1024 * 1024) {
          return Response.json(
            { error: "Playlist is too large" },
            { status: 413 }
          );
        }
        const text = await upstream.text();
        const rewritten = await rewriteM3u8(
          text,
          finalUrl,
          reqUrl.origin,
          rawRef ? safeRef : null,
          secret
        );
        return new Response(rewritten, {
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

      const responseHeaders = new Headers({
        "Content-Type": isVtt ? "text/vtt; charset=utf-8" : contentType,
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=86400",
      });
      for (const h of ["content-range", "accept-ranges", "content-length"]) {
        const v = upstream.headers.get(h);
        if (v) responseHeaders.set(h, v);
      }

      return new Response(upstream.body, {
        status: upstream.status,
        headers: responseHeaders,
      });
    } catch (err) {
      console.error(
        JSON.stringify({
          event: "proxy_fetch_error",
          host: parsed.hostname,
          message: String(err),
        })
      );
      return Response.json({ error: "Proxy fetch failed" }, { status: 502 });
    }
  },
};

export default worker;
