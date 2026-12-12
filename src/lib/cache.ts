type CacheEntry<T> = { value: T; expiresAt: number };

const memCache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || "";
const HAS_REDIS = Boolean(REDIS_URL && REDIS_TOKEN);

const CF_CACHE_URL = (process.env.CF_CACHE_URL || "").replace(/\/+$/, "");
const CF_CACHE_TOKEN =
  process.env.CF_CACHE_TOKEN || process.env.PROXY_SIGNING_SECRET || "";
const HAS_CF_CACHE = Boolean(CF_CACHE_URL && CF_CACHE_TOKEN);

const KEY_PREFIX = "mw:v1:";

async function distributedGet<T>(key: string): Promise<T | null> {
  const fullKey = KEY_PREFIX + key;
  if (HAS_REDIS) {
    try {
      const res = await fetch(
        `${REDIS_URL}/get/${encodeURIComponent(fullKey)}`,
        {
          headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
          cache: "no-store",
          signal: AbortSignal.timeout(1200),
        }
      );
      if (!res.ok) return null;
      const json = (await res.json()) as { result?: string | null };
      if (typeof json?.result !== "string" || !json.result) return null;
      return JSON.parse(json.result) as T;
    } catch {
      return null;
    }
  }

  if (HAS_CF_CACHE) {
    try {
      const res = await fetch(
        `${CF_CACHE_URL}?key=${encodeURIComponent(fullKey)}`,
        {
          headers: { Authorization: `Bearer ${CF_CACHE_TOKEN}` },
          cache: "no-store",
          signal: AbortSignal.timeout(1500),
        }
      );
      if (!res.ok) return null;
      const parsed = (await res.json()) as T;
      return parsed ?? null;
    } catch {
      return null;
    }
  }

  return null;
}

async function distributedSet<T>(
  key: string,
  value: T,
  ttlMs: number
): Promise<void> {
  const fullKey = KEY_PREFIX + key;
  const ttlSeconds = Math.max(60, Math.ceil(ttlMs / 1000));

  if (HAS_REDIS) {
    try {
      await fetch(REDIS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${REDIS_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          "SET",
          fullKey,
          JSON.stringify(value),
          "EX",
          ttlSeconds,
        ]),
        cache: "no-store",
        signal: AbortSignal.timeout(1200),
      });
    } catch {
      // non-fatal: local memCache still holds the value
    }
    return;
  }

  if (HAS_CF_CACHE) {
    try {
      await fetch(CF_CACHE_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${CF_CACHE_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ key: fullKey, value, ttl: ttlSeconds }),
        cache: "no-store",
        signal: AbortSignal.timeout(800),
      });
    } catch {
      // non-fatal
    }
  }
}

function setMemCache<T>(key: string, value: T, ttlMs: number): void {
  if (memCache.size > 500) {
    const oldest = memCache.keys().next().value;
    if (oldest) memCache.delete(oldest);
  }
  memCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export async function cachedFetch<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const hit = memCache.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }

  const existing = inflight.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const p = (async () => {
    try {
      const distHit = await distributedGet<T>(key);
      const isDistEmptyArray =
        Array.isArray(distHit) && distHit.length === 0;
      if (distHit !== null && distHit !== undefined && !isDistEmptyArray) {
        setMemCache(key, distHit, Math.min(ttlMs, 5 * 60 * 1000));
        return distHit;
      }

      const value = await loader();
      const isEmptyArray = Array.isArray(value) && value.length === 0;
      if (value !== null && value !== undefined && !isEmptyArray) {
        setMemCache(key, value, ttlMs);
        await distributedSet(key, value, ttlMs);
      }
      return value;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, p);
  return p;
}
