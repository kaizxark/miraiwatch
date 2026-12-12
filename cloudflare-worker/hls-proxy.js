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

function withTimeout(promise, ms = 5000) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("D1 call timed out")), ms);
    }),
  ]);
}

function sanitizeAvatarUrl(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

async function handleComments(request, reqUrl, env, secret) {
  if (!env.DB) {
    return Response.json({ error: "Comments DB not configured" }, { status: 503 });
  }
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!(await constantTimeEqual(token, secret))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    if (request.method === "GET") {
      const animeKey = (reqUrl.searchParams.get("animeKey") || "").trim().slice(0, 128);
      if (!animeKey) {
        return Response.json({ error: "Missing animeKey" }, { status: 400 });
      }
      const episode = (reqUrl.searchParams.get("episode") || "").trim().slice(0, 32);
      const scope = reqUrl.searchParams.get("scope") === "all" ? "all" : "episode";
      const sort = reqUrl.searchParams.get("sort") === "top" ? "top" : "newest";
      const limit = Math.max(1, Math.min(50, Number(reqUrl.searchParams.get("limit")) || 25));
      const offset = Math.max(0, Math.min(2000, Number(reqUrl.searchParams.get("offset")) || 0));
      const viewerId = (reqUrl.searchParams.get("viewerId") || "").trim().slice(0, 128);

      const useEpisodeFilter = scope === "episode" && episode.length > 0;
      const orderClause =
        sort === "top"
          ? "ORDER BY likes_count DESC, created_at DESC"
          : "ORDER BY created_at DESC";

      const listSql = useEpisodeFilter
        ? `SELECT id, anime_key, anime_title, episode_number, parent_id, user_id, author_name, author_avatar, body, likes_count, replies_count, created_at
           FROM comments
           WHERE anime_key = ? AND episode_number = ? AND parent_id IS NULL
           ${orderClause} LIMIT ? OFFSET ?`
        : `SELECT id, anime_key, anime_title, episode_number, parent_id, user_id, author_name, author_avatar, body, likes_count, replies_count, created_at
           FROM comments
           WHERE anime_key = ? AND parent_id IS NULL
           ${orderClause} LIMIT ? OFFSET ?`;

      const listStmt = useEpisodeFilter
        ? env.DB.prepare(listSql).bind(animeKey, episode, limit, offset)
        : env.DB.prepare(listSql).bind(animeKey, limit, offset);

      const batchStmts = [
        listStmt,
        env.DB.prepare(
          "SELECT COUNT(*) AS cnt FROM comments WHERE anime_key = ? AND parent_id IS NULL"
        ).bind(animeKey),
      ];
      if (episode.length > 0) {
        batchStmts.push(
          env.DB.prepare(
            "SELECT COUNT(*) AS cnt FROM comments WHERE anime_key = ? AND episode_number = ? AND parent_id IS NULL"
          ).bind(animeKey, episode)
        );
      }

      const batchResults = await withTimeout(env.DB.batch(batchStmts));
      const rows = batchResults[0]?.results || [];
      const allCount = Number(batchResults[1]?.results?.[0]?.cnt || 0);
      const episodeCount =
        episode.length > 0
          ? Number(batchResults[2]?.results?.[0]?.cnt || 0)
          : allCount;

      const parentIds = rows.map((r) => String(r.id));
      let replies = [];
      if (parentIds.length > 0) {
        const placeholders = parentIds.map(() => "?").join(",");
        const replyRes = await withTimeout(
          env.DB.prepare(
            `SELECT id, anime_key, anime_title, episode_number, parent_id, user_id, author_name, author_avatar, body, likes_count, replies_count, created_at
             FROM comments
             WHERE parent_id IN (${placeholders})
             ORDER BY created_at ASC LIMIT 250`
          )
            .bind(...parentIds)
            .all()
        );
        replies = replyRes.results || [];
      }

      const likedSet = new Set();
      if (viewerId && (rows.length > 0 || replies.length > 0)) {
        const allIds = [
          ...parentIds,
          ...replies.map((r) => String(r.id)),
        ].slice(0, 300);
        const placeholders = allIds.map(() => "?").join(",");
        const likeRes = await withTimeout(
          env.DB.prepare(
            `SELECT comment_id FROM comment_likes WHERE user_id = ? AND comment_id IN (${placeholders})`
          )
            .bind(viewerId, ...allIds)
            .all()
        );
        for (const item of likeRes.results || []) {
          likedSet.add(String(item.comment_id));
        }
      }

      const repliesByParent = new Map();
      for (const r of replies) {
        const pid = String(r.parent_id || "");
        const arr = repliesByParent.get(pid) || [];
        arr.push({
          ...r,
          viewerLiked: likedSet.has(String(r.id)),
        });
        repliesByParent.set(pid, arr);
      }

      const formatted = rows.map((r) => ({
        ...r,
        viewerLiked: likedSet.has(String(r.id)),
        replies: repliesByParent.get(String(r.id)) || [],
      }));

      return Response.json({
        comments: formatted,
        counts: {
          episode: episodeCount,
          all: allCount,
        },
        hasMore: rows.length === limit,
      });
    }

    if (request.method === "POST") {
      const payload = await request.json();
      const action = payload?.action === "toggle_like" ? "toggle_like" : "create";

      if (action === "toggle_like") {
        const commentId = String(payload?.commentId || "").trim();
        const userId = String(payload?.userId || "").trim();
        if (!commentId || !userId) {
          return Response.json({ error: "Missing commentId or userId" }, { status: 400 });
        }

        const existingComment = await withTimeout(
          env.DB.prepare("SELECT id, likes_count FROM comments WHERE id = ?")
            .bind(commentId)
            .first()
        );
        if (!existingComment) {
          return Response.json({ error: "Comment not found" }, { status: 404 });
        }

        const existingLike = await withTimeout(
          env.DB.prepare(
            "SELECT comment_id FROM comment_likes WHERE comment_id = ? AND user_id = ?"
          )
            .bind(commentId, userId)
            .first()
        );

        const now = Date.now();
        if (existingLike) {
          await withTimeout(
            env.DB.batch([
              env.DB.prepare(
                "DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?"
              ).bind(commentId, userId),
              env.DB.prepare(
                "UPDATE comments SET likes_count = MAX(0, likes_count - 1) WHERE id = ?"
              ).bind(commentId),
            ])
          );
        } else {
          await withTimeout(
            env.DB.batch([
              env.DB.prepare(
                "INSERT OR IGNORE INTO comment_likes (comment_id, user_id, created_at) VALUES (?, ?, ?)"
              ).bind(commentId, userId, now),
              env.DB.prepare(
                "UPDATE comments SET likes_count = likes_count + 1 WHERE id = ?"
              ).bind(commentId),
            ])
          );
        }

        const updated = await withTimeout(
          env.DB.prepare("SELECT likes_count FROM comments WHERE id = ?")
            .bind(commentId)
            .first()
        );

        return Response.json({
          liked: !existingLike,
          likesCount: Number(updated?.likes_count ?? existingComment.likes_count ?? 0),
        });
      }

      // action === "create"
      const animeKey = String(payload?.animeKey || "").trim().slice(0, 128);
      const animeTitle = payload?.animeTitle
        ? String(payload.animeTitle).trim().slice(0, 160)
        : null;
      const episodeNumber = String(payload?.episodeNumber || "").trim().slice(0, 32);
      const userId = String(payload?.userId || "").trim().slice(0, 128);
      const authorName = String(payload?.authorName || "Anime Fan").trim().slice(0, 80) || "Anime Fan";
      const authorAvatar = sanitizeAvatarUrl(payload?.authorAvatar);
      const rawBody = String(payload?.body || "")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        .trim();
      const parentIdRaw = payload?.parentId ? String(payload.parentId).trim() : null;

      if (!animeKey || !userId || rawBody.length === 0 || rawBody.length > 1000) {
        return Response.json(
          { error: "Invalid comment payload (must be 1-1000 characters)" },
          { status: 400 }
        );
      }

      const now = Date.now();
      const recentCheck = await withTimeout(
        env.DB.prepare(
          "SELECT COUNT(*) AS cnt FROM comments WHERE user_id = ? AND created_at > ?"
        )
          .bind(userId, now - 60000)
          .first()
      );
      if (Number(recentCheck?.cnt || 0) >= 6) {
        return Response.json(
          { error: "Posting too fast. Please wait a moment." },
          { status: 429 }
        );
      }

      let effectiveParentId = null;
      if (parentIdRaw) {
        const parentRow = await withTimeout(
          env.DB.prepare(
            "SELECT id, anime_key, parent_id FROM comments WHERE id = ?"
          )
            .bind(parentIdRaw)
            .first()
        );
        if (!parentRow || String(parentRow.anime_key) !== animeKey) {
          return Response.json({ error: "Parent comment not found" }, { status: 404 });
        }
        effectiveParentId = parentRow.parent_id
          ? String(parentRow.parent_id)
          : String(parentRow.id);
      }

      const id = crypto.randomUUID();
      const stmts = [
        env.DB.prepare(
          `INSERT INTO comments (
             id, anime_key, anime_title, episode_number, parent_id,
             user_id, author_name, author_avatar, body, likes_count, replies_count, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`
        ).bind(
          id,
          animeKey,
          animeTitle,
          episodeNumber,
          effectiveParentId,
          userId,
          authorName,
          authorAvatar,
          rawBody,
          now
        ),
      ];
      if (effectiveParentId) {
        stmts.push(
          env.DB.prepare(
            "UPDATE comments SET replies_count = replies_count + 1 WHERE id = ?"
          ).bind(effectiveParentId)
        );
      }
      await withTimeout(env.DB.batch(stmts));

      return Response.json(
        {
          comment: {
            id,
            anime_key: animeKey,
            anime_title: animeTitle,
            episode_number: episodeNumber,
            parent_id: effectiveParentId,
            user_id: userId,
            author_name: authorName,
            author_avatar: authorAvatar,
            body: rawBody,
            likes_count: 0,
            replies_count: 0,
            created_at: now,
            viewerLiked: false,
            replies: [],
          },
        },
        { status: 201 }
      );
    }

    if (request.method === "DELETE") {
      const id = (reqUrl.searchParams.get("id") || "").trim();
      const userId = (reqUrl.searchParams.get("userId") || "").trim();
      if (!id || !userId) {
        return Response.json({ error: "Missing id or userId" }, { status: 400 });
      }

      const existing = await withTimeout(
        env.DB.prepare("SELECT id, user_id, parent_id FROM comments WHERE id = ?")
          .bind(id)
          .first()
      );
      if (!existing) {
        return Response.json({ error: "Comment not found" }, { status: 404 });
      }
      if (String(existing.user_id) !== userId) {
        return Response.json({ error: "Forbidden" }, { status: 403 });
      }

      const stmts = [
        env.DB.prepare(
          "DELETE FROM comment_likes WHERE comment_id = ? OR comment_id IN (SELECT id FROM comments WHERE parent_id = ?)"
        ).bind(id, id),
        env.DB.prepare("DELETE FROM comments WHERE parent_id = ?").bind(id),
        env.DB.prepare("DELETE FROM comments WHERE id = ?").bind(id),
      ];
      if (existing.parent_id) {
        stmts.push(
          env.DB.prepare(
            "UPDATE comments SET replies_count = MAX(0, replies_count - 1) WHERE id = ?"
          ).bind(String(existing.parent_id))
        );
      }
      await withTimeout(env.DB.batch(stmts));
      return Response.json({ ok: true });
    }

    return new Response("Method Not Allowed", { status: 405 });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "comments_db_error",
        message: String(err),
      })
    );
    return Response.json({ error: "Comments storage error" }, { status: 500 });
  }
}

const worker = {
  async fetch(request, env, ctx) {
    const reqUrl = new URL(request.url);
    const secret = env.PROXY_SIGNING_SECRET || "miraiwatch-hls-proxy-v1";

    if (reqUrl.pathname === "/__cache") {
      return handleKvCache(request, reqUrl, env, ctx, secret);
    }

    if (reqUrl.pathname === "/__comments") {
      return handleComments(request, reqUrl, env, secret);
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
