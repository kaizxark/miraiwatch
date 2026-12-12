import type {
  AniListMedia,
  AnimeEpisode,
  EpisodeStreamPayload,
} from "@/lib/anime-api";

export interface CachedAnimePreview {
  id: number;
  title: string;
  romaji?: string;
  poster: string;
  bannerImage?: string | null;
  description?: string | null;
  score?: string | null;
  format?: string | null;
  episodes?: number | null;
  seasonYear?: number | null;
  genres?: string[];
}

export interface CachedEpisodesPayload {
  origin: string;
  slug: string;
  episodes: AnimeEpisode[];
}

const previewMap = new Map<string, CachedAnimePreview>();
const detailMap = new Map<number, AniListMedia>();
const episodesMap = new Map<string, CachedEpisodesPayload>();
const streamMap = new Map<string, { payload: EpisodeStreamPayload; cachedAt: number }>();
const inflightEpisodes = new Map<string, Promise<CachedEpisodesPayload | null>>();
const inflightStreams = new Map<string, Promise<EpisodeStreamPayload | null>>();

function readSession<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeSession<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function cleanText(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\(Source:[^)]+\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function setAnimePreview(preview: CachedAnimePreview): void {
  const key = `id-${preview.id}`;
  const existing = previewMap.get(key) || readSession<CachedAnimePreview>(`mw_prev_${key}`);
  const merged: CachedAnimePreview = {
    ...existing,
    ...preview,
    title: preview.title || existing?.title || "Untitled",
    poster: preview.poster || existing?.poster || "",
    bannerImage: preview.bannerImage ?? existing?.bannerImage ?? null,
    description: preview.description ?? existing?.description ?? null,
    score: preview.score ?? existing?.score ?? null,
    format: preview.format ?? existing?.format ?? null,
    episodes: preview.episodes ?? existing?.episodes ?? null,
    seasonYear: preview.seasonYear ?? existing?.seasonYear ?? null,
    genres:
      preview.genres && preview.genres.length > 0
        ? preview.genres
        : existing?.genres,
    romaji: preview.romaji || existing?.romaji,
  };

  if (previewMap.size > 250) {
    const oldest = previewMap.keys().next().value;
    if (oldest) previewMap.delete(oldest);
  }
  previewMap.set(key, merged);
  writeSession(`mw_prev_${key}`, merged);
}

export function previewFromAniListMedia(media: AniListMedia): CachedAnimePreview {
  return {
    id: media.id,
    title: (media.title.english || media.title.romaji || "Untitled").trim(),
    romaji: media.title.romaji,
    poster: media.coverImage.extraLarge || media.coverImage.large || "",
    bannerImage: media.bannerImage,
    description: cleanText(media.description),
    score: media.averageScore ? (media.averageScore / 10).toFixed(1) : null,
    format: media.format,
    episodes: media.episodes,
    seasonYear: media.seasonYear,
    genres: media.genres,
  };
}

export function setAnimePreviewsFromMedia(list: AniListMedia[]): void {
  for (const media of list) {
    if (media?.id) {
      setAnimePreview(previewFromAniListMedia(media));
    }
  }
}

export function getAnimePreview(slugOrId: string | number): CachedAnimePreview | null {
  const key =
    typeof slugOrId === "number"
      ? `id-${slugOrId}`
      : slugOrId.startsWith("id-")
        ? slugOrId
        : `id-${slugOrId}`;
  const mem = previewMap.get(key);
  if (mem) return mem;
  const stored = readSession<CachedAnimePreview>(`mw_prev_${key}`);
  if (stored) {
    previewMap.set(key, stored);
    return stored;
  }
  return null;
}

export function setAnimeDetail(media: AniListMedia): void {
  if (detailMap.size > 100) {
    const oldest = detailMap.keys().next().value;
    if (oldest) detailMap.delete(oldest);
  }
  detailMap.set(media.id, media);
  setAnimePreview(previewFromAniListMedia(media));
  writeSession(`mw_detail_id-${media.id}`, media);
}

export function getAnimeDetail(id: number): AniListMedia | null {
  const mem = detailMap.get(id);
  if (mem) return mem;
  const stored = readSession<AniListMedia>(`mw_detail_id-${id}`);
  if (stored) {
    detailMap.set(id, stored);
    return stored;
  }
  return null;
}

export function setCachedEpisodes(
  slug: string,
  payload: CachedEpisodesPayload
): void {
  episodesMap.set(slug, payload);
  if (payload.episodes.length > 0) {
    writeSession(`mw_eps_v3_${slug}`, payload);
  }
}

export function getCachedEpisodes(slug: string): CachedEpisodesPayload | null {
  const mem = episodesMap.get(slug);
  if (mem && mem.episodes.length > 0) return mem;
  const stored = readSession<CachedEpisodesPayload>(`mw_eps_v3_${slug}`);
  if (stored && stored.episodes?.length > 0) {
    episodesMap.set(slug, stored);
    return stored;
  }
  return null;
}

export function setCachedStream(
  origin: string,
  uid: string,
  payload: EpisodeStreamPayload
): void {
  const key = `${origin}::${uid}`;
  if (streamMap.size > 80) {
    const oldest = streamMap.keys().next().value;
    if (oldest) streamMap.delete(oldest);
  }
  const entry = { payload, cachedAt: Date.now() };
  streamMap.set(key, entry);
  writeSession(`mw_stream_${key}`, entry);
}

export function getCachedStream(
  origin: string,
  uid: string
): EpisodeStreamPayload | null {
  const key = `${origin}::${uid}`;
  const maxAgeMs = origin.startsWith("zoko:") ? 5 * 60 * 1000 : 45 * 1000;
  const mem = streamMap.get(key);
  if (mem && Date.now() - mem.cachedAt < maxAgeMs) {
    return mem.payload;
  }
  const stored = readSession<{ payload: EpisodeStreamPayload; cachedAt: number }>(
    `mw_stream_${key}`
  );
  if (stored?.payload && Date.now() - stored.cachedAt < maxAgeMs) {
    streamMap.set(key, stored);
    return stored.payload;
  }
  return null;
}

export function prefetchAnimeEpisodes(opts: {
  anilistId: number;
  englishTitle: string;
  romajiTitle?: string;
  anilistSlug: string;
  year?: number | null;
  expectedEpisodes?: number | null;
  format?: string | null;
}): Promise<CachedEpisodesPayload | null> {
  const existing = getCachedEpisodes(opts.anilistSlug);
  if (existing) return Promise.resolve(existing);

  const pending = inflightEpisodes.get(opts.anilistSlug);
  if (pending) return pending;

  const params = new URLSearchParams({
    title: opts.englishTitle,
    romaji: opts.romajiTitle || opts.englishTitle,
    anilistId: String(opts.anilistId),
  });
  if (opts.year) params.set("year", String(opts.year));
  if (opts.expectedEpisodes) params.set("episodes", String(opts.expectedEpisodes));
  if (opts.format) params.set("format", opts.format);

  const p = fetch(`/api/episodes?${params.toString()}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((json: CachedEpisodesPayload | null) => {
      if (json?.episodes?.length) {
        setCachedEpisodes(opts.anilistSlug, json);
        return json;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inflightEpisodes.delete(opts.anilistSlug);
    });

  inflightEpisodes.set(opts.anilistSlug, p);
  return p;
}

export function prefetchEpisodeStream(
  uid: string,
  origin: string,
  opts?: { slug?: string; epNumber?: string }
): Promise<EpisodeStreamPayload | null> {
  if (!uid || !origin) return Promise.resolve(null);
  const existing = getCachedStream(origin, uid);
  if (existing) return Promise.resolve(existing);

  const key = `${origin}::${uid}`;
  const pending = inflightStreams.get(key);
  if (pending) return pending;

  const params = new URLSearchParams({ origin });
  if (opts?.slug) params.set("slug", opts.slug);
  if (opts?.epNumber) params.set("ep", opts.epNumber);

  const p = fetch(`/api/watch/${encodeURIComponent(uid)}?${params.toString()}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((json: EpisodeStreamPayload | null) => {
      if (json?.episode?.streamUrl) {
        setCachedStream(origin, uid, json);
        return json;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inflightStreams.delete(key);
    });

  inflightStreams.set(key, p);
  return p;
}
