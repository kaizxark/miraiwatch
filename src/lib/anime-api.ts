import { cachedFetch } from "@/lib/cache";
import { buildProxyUrl } from "@/lib/proxy-url";

export interface SeasonNode {
  id: number;
  title: string;
  romaji: string;
  format: string | null;
  episodes: number | null;
  seasonYear: number | null;
  coverImage: string;
  relationLabel?: string;
}

export interface AniListMedia {
  id: number;
  idMal?: number | null;
  nextAiringEpisode?: { episode: number } | null;
  title: {
    romaji: string;
    english: string | null;
    native: string | null;
  };
  coverImage: {
    extraLarge: string;
    large: string;
  };
  bannerImage: string | null;
  description: string | null;
  episodes: number | null;
  averageScore: number | null;
  genres: string[];
  seasonYear: number | null;
  format: string | null;
  status: string | null;
  duration?: number | null;
  season?: string | null;
  seasons?: SeasonNode[];
  relatedAnime?: SeasonNode[];
}

export interface AnimeSearchResult {
  _id: string;
  title: string;
  alternativeTitle?: {
    english?: string;
    native?: string;
    romaji?: string;
  };
  link: string;
  episodes?: number;
  rate?: string;
  genres?: string[];
  animeSeason?: {
    season?: string;
    year?: number;
  };
  posterImage?: {
    large?: string;
    medium?: string;
    original?: string;
  };
  mappings?: {
    anilist?: number;
    myanimelist?: number;
  };
}

export interface AnimeDetail {
  _id: string;
  title: string;
  link: string;
  type?: string;
  duration?: number;
  synopsys?: string;
  genres?: string[];
  animeSeason?: {
    season?: string;
    year?: number;
  };
  posterImage?: {
    large?: string;
    medium?: string;
    original?: string;
  };
  alternativeTitle?: {
    english?: string;
    native?: string;
    romaji?: string;
  };
  mappings?: {
    anilist?: number;
    myanimelist?: number;
  };
}

export interface AnimeEpisode {
  _id: string;
  uid: string;
  number: string;
  title?: string;
  image?: string;
  origin: string;
}

export interface SubtitleTrack {
  src: string;
  label: string;
  type: string;
}

export interface SkipSegment {
  startTime?: number;
  endTime?: number;
}

export interface EpisodeStreamPayload {
  episode: {
    _id: string;
    uid: string;
    number: string;
    title?: string;
    image?: string;
    origin: string;
    streamUrl: string;
    backupStreamUrl?: string;
    subtitles: SubtitleTrack[];
    skipData?: {
      op?: SkipSegment;
      ed?: SkipSegment;
      intro?: SkipSegment;
      outro?: SkipSegment;
    };
  };
  episodeList: AnimeEpisode[];
  animeData: AnimeDetail;
}

const AP_BASE = "https://api.animeparadise.moe";
const AP_STREAM_BASE = "https://stream.animeparadise.moe";
const AP_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Referer: "https://www.animeparadise.moe/",
  Origin: "https://www.animeparadise.moe",
};

export function cleanEnglishTitle(title?: {
  english?: string | null;
  romaji?: string | null;
}): string {
  return (title?.english || title?.romaji || "Untitled").trim();
}

export function cleanSynopsis(text?: string | null): string {
  if (!text) return "";
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\(Source:[^)]+\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function optimizeThumbUrl(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace("/t/p/w1920_and_h1080_bestv2/", "/t/p/w300/");
}

const HOME_MEDIA_FIELDS = `
  id
  title { romaji english }
  coverImage { extraLarge large }
  bannerImage
  description(asHtml: false)
  episodes
  averageScore
  genres
  seasonYear
  format
  status
`;

export async function getHomeTrending(): Promise<AniListMedia[]> {
  return cachedFetch("home_trending_v3", 20 * 60 * 1000, async () => {
    const query = `
      query {
        Page(page: 1, perPage: 20) {
          media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
            ${HOME_MEDIA_FIELDS}
          }
        }
      }
    `;
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query }),
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`AniList request failed: ${res.status}`);
    const json = await res.json();
    return json?.data?.Page?.media ?? [];
  });
}

export async function getHomeSecondaryCatalog(): Promise<{
  popular: AniListMedia[];
  topRated: AniListMedia[];
}> {
  return cachedFetch("home_secondary_v3", 20 * 60 * 1000, async () => {
    const query = `
      query {
        popular: Page(page: 1, perPage: 20) {
          media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
            ${HOME_MEDIA_FIELDS}
          }
        }
        topRated: Page(page: 1, perPage: 20) {
          media(type: ANIME, sort: SCORE_DESC, isAdult: false) {
            ${HOME_MEDIA_FIELDS}
          }
        }
      }
    `;
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query }),
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`AniList request failed: ${res.status}`);
    const json = await res.json();
    return {
      popular: json?.data?.popular?.media ?? [],
      topRated: json?.data?.topRated?.media ?? [],
    };
  });
}

export async function getHomeCatalog(): Promise<{
  trending: AniListMedia[];
  popular: AniListMedia[];
  topRated: AniListMedia[];
}> {
  return cachedFetch("home_catalog_v2", 20 * 60 * 1000, async () => {
    const query = `
      query {
        trending: Page(page: 1, perPage: 20) {
          media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
            id
            title { romaji english }
            coverImage { extraLarge large }
            bannerImage
            description(asHtml: false)
            episodes
            averageScore
            genres
            seasonYear
            format
            status
          }
        }
        popular: Page(page: 1, perPage: 20) {
          media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
            id
            title { romaji english }
            coverImage { extraLarge large }
            bannerImage
            description(asHtml: false)
            episodes
            averageScore
            genres
            seasonYear
            format
            status
          }
        }
        topRated: Page(page: 1, perPage: 20) {
          media(type: ANIME, sort: SCORE_DESC, isAdult: false) {
            id
            title { romaji english }
            coverImage { extraLarge large }
            bannerImage
            description(asHtml: false)
            episodes
            averageScore
            genres
            seasonYear
            format
            status
          }
        }
      }
    `;

    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query }),
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      throw new Error(`AniList request failed: ${res.status}`);
    }

    const json = await res.json();
    return {
      trending: json?.data?.trending?.media ?? [],
      popular: json?.data?.popular?.media ?? [],
      topRated: json?.data?.topRated?.media ?? [],
    };
  });
}

export async function searchAniList(q: string): Promise<AniListMedia[]> {
  const clean = q.trim();
  if (!clean) return [];
  return cachedFetch(`al_search:${clean.toLowerCase()}`, 15 * 60 * 1000, async () => {
    const query = `
      query ($search: String) {
        Page(page: 1, perPage: 20) {
          media(type: ANIME, search: $search, isAdult: false, sort: POPULARITY_DESC) {
            id
            title { romaji english }
            coverImage { extraLarge large }
            bannerImage
            description(asHtml: false)
            episodes
            averageScore
            genres
            seasonYear
            format
            status
          }
        }
      }
    `;

    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables: { search: clean } }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json?.data?.Page?.media ?? [];
  });
}

export async function getSearchAnimePage({
  q = "",
  genre = "",
  page = 1,
}: {
  q?: string;
  genre?: string;
  page?: number;
} = {}): Promise<{ items: AniListMedia[]; hasNextPage: boolean }> {
  const cleanQuery = q.trim();
  const cleanGenre = genre.trim();
  const currentPage = Number.isFinite(page)
    ? Math.max(1, Math.min(100, Math.floor(page)))
    : 1;
  const mode = cleanGenre
    ? `genre:${cleanGenre.toLowerCase()}`
    : cleanQuery
      ? `q:${cleanQuery.toLowerCase()}`
      : "trending";

  return cachedFetch(`search_page:${mode}:${currentPage}`, 15 * 60 * 1000, async () => {
    const sort = cleanQuery ? "POPULARITY_DESC" : cleanGenre ? "POPULARITY_DESC" : "TRENDING_DESC";
    const query = `
      query ($page: Int!, $search: String, $genre: String) {
        Page(page: $page, perPage: 24) {
          pageInfo { hasNextPage }
          media(
            type: ANIME
            search: $search
            genre: $genre
            isAdult: false
            sort: ${sort}
          ) {
            id
            title { romaji english }
            coverImage { extraLarge large }
            bannerImage
            description(asHtml: false)
            episodes
            averageScore
            genres
            seasonYear
            format
          }
        }
      }
    `;

    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        query,
        variables: {
          page: currentPage,
          search: cleanQuery || null,
          genre: cleanGenre || null,
        },
      }),
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`AniList search failed: ${res.status}`);

    const json = await res.json();
    const resultPage = json?.data?.Page;
    if (!resultPage) throw new Error("AniList returned no search page");
    return {
      items: resultPage.media ?? [],
      hasNextPage: Boolean(resultPage.pageInfo?.hasNextPage),
    };
  });
}

interface RawRelationNode {
  id: number;
  type: string;
  format: string | null;
  title: { romaji: string; english?: string | null };
  coverImage: { large: string };
  episodes: number | null;
  seasonYear: number | null;
  relations?: {
    edges: {
      relationType: string;
      node: RawRelationNode;
    }[];
  };
}

function isCanonFormat(format: string | null, rootFormat: string | null): boolean {
  if (!format) return true;
  if (["TV", "ONA", "TV_SHORT", "MOVIE"].includes(format)) return true;
  if (rootFormat && format === rootFormat) return true;
  return false;
}

function extractSeasonsAndRelated(raw: RawRelationNode & {
  relations?: { edges: { relationType: string; node: RawRelationNode }[] };
}) {
  const nodes = new Map<number, SeasonNode>();
  const nextEdges = new Map<number, number[]>();
  const prevEdges = new Map<number, number[]>();
  const relatedMap = new Map<number, SeasonNode>();

  const toSeasonNode = (n: RawRelationNode, relationLabel?: string): SeasonNode => ({
    id: n.id,
    title: cleanEnglishTitle(n.title),
    romaji: n.title.romaji,
    format: n.format,
    episodes: n.episodes,
    seasonYear: n.seasonYear,
    coverImage: n.coverImage?.large || "",
    relationLabel,
  });

  const rootNode = toSeasonNode(raw);
  nodes.set(raw.id, rootNode);

  const link = (fromId: number, toId: number) => {
    const arr = nextEdges.get(fromId) || [];
    if (!arr.includes(toId)) arr.push(toId);
    nextEdges.set(fromId, arr);

    const pArr = prevEdges.get(toId) || [];
    if (!pArr.includes(fromId)) pArr.push(fromId);
    prevEdges.set(toId, pArr);
  };

  const visit = (parent: RawRelationNode, depth: number) => {
    const edges = parent.relations?.edges || [];
    for (const edge of edges) {
      const child = edge.node;
      if (!child || child.type !== "ANIME") continue;

      if (
        (edge.relationType === "PREQUEL" || edge.relationType === "SEQUEL") &&
        isCanonFormat(child.format, raw.format)
      ) {
        if (!nodes.has(child.id)) {
          nodes.set(child.id, toSeasonNode(child));
        }
        if (edge.relationType === "SEQUEL") {
          link(parent.id, child.id);
        } else {
          link(child.id, parent.id);
        }
        if (depth < 6 && child.relations) {
          visit(child, depth + 1);
        }
      } else if (
        depth === 0 &&
        ["SIDE_STORY", "PARENT", "SPIN_OFF", "ALTERNATIVE"].includes(edge.relationType) &&
        ["MOVIE", "TV", "OVA", "SPECIAL"].includes(child.format || "")
      ) {
        if (!relatedMap.has(child.id) && child.id !== raw.id) {
          const label =
            child.format === "MOVIE"
              ? "Movie"
              : edge.relationType === "SIDE_STORY"
                ? "Side Story"
                : edge.relationType === "SPIN_OFF"
                  ? "Spin-Off"
                  : child.format || "Related";
          relatedMap.set(child.id, toSeasonNode(child, label));
        }
      }
    }
  };

  visit(raw, 0);

  // Order connected main-chain seasons chronologically (prequel -> sequel)
  const visited = new Set<number>();
  const ordered: SeasonNode[] = [];

  // Walk backward to earliest prequel from root
  let startId = raw.id;
  const backGuard = new Set<number>();
  while (!backGuard.has(startId)) {
    backGuard.add(startId);
    const prevs = (prevEdges.get(startId) || []).filter(
      (id) => nodes.get(id)?.format !== "MOVIE" || nodes.get(startId)?.format === "MOVIE"
    );
    const bestPrev = prevs.sort(
      (a, b) => (nodes.get(a)?.seasonYear || 9999) - (nodes.get(b)?.seasonYear || 9999)
    )[0];
    if (bestPrev && !backGuard.has(bestPrev)) {
      startId = bestPrev;
    } else {
      break;
    }
  }

  // BFS/DFS forward from startId along SEQUEL links, then fallback sort by year
  const queue = [startId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);
    const node = nodes.get(curr);
    if (node) ordered.push(node);
    const nexts = (nextEdges.get(curr) || []).sort(
      (a, b) => (nodes.get(a)?.seasonYear || 9999) - (nodes.get(b)?.seasonYear || 9999)
    );
    for (const n of nexts) {
      if (!visited.has(n)) queue.push(n);
    }
  }

  // Append any remaining prequel/sequel nodes not yet visited, sorted by year
  const remaining = Array.from(nodes.values())
    .filter((n) => !visited.has(n.id))
    .sort((a, b) => (a.seasonYear || 9999) - (b.seasonYear || 9999) || a.id - b.id);

  const seasons = [...ordered, ...remaining];
  const seasonIds = new Set(seasons.map((s) => s.id));
  const relatedAnime = Array.from(relatedMap.values()).filter(
    (r) => !seasonIds.has(r.id)
  );

  return { seasons, relatedAnime };
}

export async function getAniListById(id: number): Promise<AniListMedia | null> {
  return cachedFetch(`al_id_v4:${id}`, 30 * 60 * 1000, async () => {
    const relFields = `
      id
      type
      format
      title { romaji english }
      coverImage { large }
      episodes
      seasonYear
    `;

    const query = `
      query ($id: Int) {
        Media(id: $id, type: ANIME) {
          id
          idMal
          type
          title { romaji english }
          coverImage { extraLarge large }
          bannerImage
          description(asHtml: false)
          episodes
          nextAiringEpisode { episode }
          averageScore
          genres
          seasonYear
          season
          duration
          format
          status
          relations {
            edges {
              relationType
              node {
                ${relFields}
                relations {
                  edges {
                    relationType
                    node {
                      ${relFields}
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables: { id } }),
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const raw = json?.data?.Media;
    if (!raw) return null;

    let { seasons, relatedAnime } = extractSeasonsAndRelated(raw);

    // One bounded head/tail expansion keeps franchise ordering useful without
    // making every detail page wait on several sequential AniList requests.
    const expandedAlready = new Set<number>([raw.id]);
    for (let round = 0; round < 1 && seasons.length >= 2; round++) {
      const headId = seasons[0].id;
      const tailId = seasons[seasons.length - 1].id;
      const expandIds = Array.from(new Set([headId, tailId])).filter(
        (eid) => !expandedAlready.has(eid)
      );
      if (expandIds.length === 0) break;
      expandIds.forEach((eid) => expandedAlready.add(eid));

      try {
        const extraRes = await fetch("https://graphql.anilist.co", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            query: `
              query ($ids: [Int]) {
                Page(page: 1, perPage: 5) {
                  media(id_in: $ids, type: ANIME) {
                    id
                    type
                    format
                    title { romaji english }
                    coverImage { large }
                    episodes
                    seasonYear
                    relations {
                      edges {
                        relationType
                        node {
                          ${relFields}
                        }
                      }
                    }
                  }
                }
              }
            `,
            variables: { ids: expandIds },
          }),
          next: { revalidate: 3600 },
          signal: AbortSignal.timeout(5000),
        });
        if (!extraRes.ok) break;
        const extraJson = await extraRes.json();
        const extraMedia: RawRelationNode[] = extraJson?.data?.Page?.media || [];
        if (extraMedia.length === 0) break;

        const extraById = new Map(extraMedia.map((m) => [m.id, m]));
        const seenAttach = new Set<number>();
        const attachExtras = (node: RawRelationNode) => {
          if (seenAttach.has(node.id)) return;
          seenAttach.add(node.id);
          for (const e of node.relations?.edges || []) {
            const ext = extraById.get(e.node.id);
            if (ext && ext.relations) {
              e.node.relations = ext.relations;
            }
            if (e.node.relations) attachExtras(e.node);
          }
        };
        attachExtras(raw);

        const expanded = extractSeasonsAndRelated(raw);
        seasons = expanded.seasons;
        relatedAnime = expanded.relatedAnime;
      } catch {
        break;
      }
    }

    return {
      ...raw,
      seasons,
      relatedAnime,
    };
  });
}

export async function getAnimeByGenre(genre: string): Promise<AniListMedia[]> {
  const key = `genre:${genre.toLowerCase()}`;
  return cachedFetch(key, 20 * 60 * 1000, async () => {
    const query = `
      query ($genre: String) {
        Page(page: 1, perPage: 24) {
          media(type: ANIME, genre: $genre, sort: POPULARITY_DESC, isAdult: false) {
            id
            title { romaji english }
            coverImage { extraLarge large }
            bannerImage
            description(asHtml: false)
            episodes
            averageScore
            genres
            seasonYear
            format
            status
          }
        }
      }
    `;

    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables: { genre } }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json?.data?.Page?.media ?? [];
  });
}

export async function searchAnime(q: string): Promise<AnimeSearchResult[]> {
  const clean = q.trim();
  if (!clean) return [];
  return cachedFetch(`ap_search:${clean.toLowerCase()}`, 15 * 60 * 1000, async () => {
    try {
      const res = await fetch(
        `${AP_BASE}/search?q=${encodeURIComponent(clean)}`,
        {
          headers: AP_HEADERS,
          next: { revalidate: 900 },
          signal: AbortSignal.timeout(6000),
        }
      );
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    } catch {
      return [];
    }
  });
}

function normalizeTitle(s?: string | null): string {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function dedupeAndSortEpisodes(rawEps: AnimeEpisode[]): AnimeEpisode[] {
  const byNumber = new Map<string, AnimeEpisode>();
  for (const ep of rawEps) {
    if (!ep?.uid) continue;
    const numKey = String(ep.number ?? "").trim() || ep._id;
    const existing = byNumber.get(numKey);
    const cleaned: AnimeEpisode = {
      ...ep,
      number: numKey,
      image: optimizeThumbUrl(ep.image),
    };
    if (!existing) {
      byNumber.set(numKey, cleaned);
    } else {
      // Prefer an entry with richer metadata (title + image)
      const existingScore =
        (existing.title ? 1 : 0) + (existing.image ? 1 : 0);
      const newScore = (cleaned.title ? 1 : 0) + (cleaned.image ? 1 : 0);
      if (newScore > existingScore) {
        byNumber.set(numKey, cleaned);
      }
    }
  }

  return Array.from(byNumber.values()).sort((a, b) => {
    const na = parseFloat(a.number);
    const nb = parseFloat(b.number);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) {
      return na - nb;
    }
    return a.number.localeCompare(b.number, undefined, { numeric: true });
  });
}

function scoreCandidate(
  cand: AnimeSearchResult,
  opts: {
    targets: string[];
    year?: number | null;
    expectedEpisodes?: number | null;
    format?: string | null;
  }
): number {
  const candTitles = [
    normalizeTitle(cand.title),
    normalizeTitle(cand.alternativeTitle?.english),
    normalizeTitle(cand.alternativeTitle?.romaji),
  ].filter(Boolean);

  let score = 0;
  let exactTitle = false;
  for (const target of opts.targets) {
    if (candTitles.includes(target)) {
      exactTitle = true;
      break;
    }
  }

  if (exactTitle) {
    score += 120;
  } else {
    let bestJaccard = 0;
    for (const target of opts.targets) {
      const tWords = new Set(target.split(" ").filter(Boolean));
      for (const ct of candTitles) {
        const cWords = new Set(ct.split(" ").filter(Boolean));
        if (tWords.size === 0 || cWords.size === 0) continue;
        let inter = 0;
        tWords.forEach((w) => {
          if (cWords.has(w)) inter++;
        });
        const union = new Set([...tWords, ...cWords]).size;
        const ratio = inter / union;
        if (ratio > bestJaccard) bestJaccard = ratio;
      }
    }
    if (bestJaccard < 0.45) {
      return -100; // Unrelated title
    }
    score += Math.round(bestJaccard * 85);
  }

  const candYear = cand.animeSeason?.year;
  if (candYear && opts.year) {
    if (candYear === opts.year) score += 50;
    else if (Math.abs(candYear - opts.year) === 1) score += 10;
    else score -= 45;
  }

  if (cand.episodes && opts.expectedEpisodes) {
    if (cand.episodes === opts.expectedEpisodes) score += 35;
    else if (Math.abs(cand.episodes - opts.expectedEpisodes) <= 2) score += 10;
    else if (opts.expectedEpisodes > 1 && cand.episodes === 1) score -= 45;
    else score -= 20;
  }

  if (opts.format === "MOVIE" && cand.episodes === 1) {
    score += 20;
  }

  return score;
}

function hasExactTitleMatch(cand: AnimeSearchResult, targets: string[]): boolean {
  const titles = [
    normalizeTitle(cand.title),
    normalizeTitle(cand.alternativeTitle?.english),
    normalizeTitle(cand.alternativeTitle?.romaji),
  ].filter(Boolean);
  return targets.some((target) => titles.includes(target));
}

async function fetchAnimeMappings(
  slug: string
): Promise<{ anilist?: number; myanimelist?: number } | null> {
  return cachedFetch(`ap_map:${slug}`, 30 * 60 * 1000, async () => {
    try {
      const res = await fetch(`${AP_BASE}/anime/${encodeURIComponent(slug)}`, {
        headers: AP_HEADERS,
        next: { revalidate: 1800 },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json?.data?.mappings ?? null;
    } catch {
      return null;
    }
  });
}

async function fetchDirectTitleCandidate(slug: string): Promise<AnimeSearchResult | null> {
  try {
    const res = await fetch(`${AP_BASE}/anime/${encodeURIComponent(slug)}`, {
      headers: AP_HEADERS,
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json())?.data;
    if (!data?._id || !data?.title || !data?.link) return null;
    return data as AnimeSearchResult;
  } catch {
    return null;
  }
}

async function fetchDirectTitleCandidates(titles: string[]): Promise<AnimeSearchResult[]> {
  const slugs = Array.from(
    new Set(
      titles
        .map(normalizeTitle)
        .filter(Boolean)
        .map((title) => title.replace(/\s+/g, "-"))
    )
  );
  return (await Promise.all(slugs.map(fetchDirectTitleCandidate))).filter(
    (candidate): candidate is AnimeSearchResult => Boolean(candidate)
  );
}

async function fetchEpisodeList(slug: string): Promise<AnimeEpisode[]> {
  return cachedFetch(`ap_ep_list:${slug}`, 10 * 60 * 1000, async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(
          `${AP_BASE}/anime/${encodeURIComponent(slug)}/episode`,
          {
            headers: AP_HEADERS,
            next: { revalidate: 600 },
            signal: AbortSignal.timeout(7000),
          }
        );
        if (res.ok) {
          const json = await res.json();
          return Array.isArray(json?.data) ? json.data : [];
        }
        if (res.status < 500 && res.status !== 429) return [];
      } catch {
        if (attempt === 1) return [];
      }
      await new Promise((resolve) => setTimeout(resolve, 180 * (attempt + 1)));
    }
    return [];
  });
}

const ZOKO_BASE = "https://zokoanime.video";
const ZOKO_OBF_KEY = "otaku-embed-v1";

interface ZokoChapter {
  title?: string;
  start?: number;
  end?: number;
}

interface ZokoPlayerPayload {
  src?: string;
  backup_src?: string;
  poster?: string;
  subtitles?: { lang?: string; label?: string; src?: string }[];
  chapters?: ZokoChapter[];
}

function deobfuscateZoko(blob: string): ZokoPlayerPayload | null {
  try {
    const raw = Buffer.from(blob, "base64").toString("latin1");
    let out = "";
    for (let i = 0; i < raw.length; i++) {
      out += String.fromCharCode(
        raw.charCodeAt(i) ^ ZOKO_OBF_KEY.charCodeAt(i % ZOKO_OBF_KEY.length)
      );
    }
    return JSON.parse(decodeURIComponent(escape(out))) as ZokoPlayerPayload;
  } catch {
    return null;
  }
}

async function fetchZokoPlayerPayload(
  malId: number,
  epNum: number
): Promise<ZokoPlayerPayload | null> {
  for (const track of ["sub", "dub"] as const) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`${ZOKO_BASE}/stream/mal/${malId}/${epNum}/${track}`, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          },
          next: { revalidate: 300 },
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) {
          if (res.status >= 500 || res.status === 429) {
            await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
            continue;
          }
          break;
        }
        const html = await res.text();
        const match = html.match(/window\.__P="([^"]+)"/);
        if (!match?.[1]) break;
        const decoded = deobfuscateZoko(match[1]);
        const primary = decoded?.src || decoded?.backup_src;
        if (decoded && primary) {
          return { ...decoded, src: primary };
        }
        break;
      } catch {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 200));
        }
      }
    }
  }
  return null;
}

async function fetchJikanEpisodeTitles(
  malId: number
): Promise<Map<number, string>> {
  const record = await cachedFetch<Record<string, string>>(
    `jikan_titles_v1:${malId}`,
    24 * 60 * 60 * 1000,
    async () => {
      const titles: Record<string, string> = {};
      try {
        const res = await fetch(
          `https://api.jikan.moe/v4/anime/${malId}/episodes?page=1`,
          {
            next: { revalidate: 86400 },
            signal: AbortSignal.timeout(2200),
          }
        );
        if (!res.ok) return titles;
        const json = await res.json();
        const list = Array.isArray(json?.data) ? json.data : [];
        for (const item of list) {
          const n = Number(item?.mal_id);
          const t = typeof item?.title === "string" ? item.title.trim() : "";
          if (Number.isFinite(n) && n > 0 && t) {
            titles[String(n)] = t;
          }
        }
      } catch {
        // non-fatal fallback
      }
      return titles;
    }
  );
  const map = new Map<number, string>();
  for (const [k, v] of Object.entries(record || {})) {
    const n = Number(k);
    if (Number.isFinite(n) && v) map.set(n, v);
  }
  return map;
}

function buildZokoEpisodeList(
  malId: number,
  anilistId: number,
  totalEps: number,
  coverImage?: string,
  titles?: Map<number, string>
): AnimeEpisode[] {
  const origin = `zoko:${malId}:${anilistId}`;
  const thumb = optimizeThumbUrl(coverImage);
  const episodes: AnimeEpisode[] = [];
  for (let i = 1; i <= totalEps; i++) {
    const uid = `zoko-${malId}-${i}`;
    episodes.push({
      _id: uid,
      uid,
      number: String(i),
      title: titles?.get(i) || `Episode ${i}`,
      image: thumb,
      origin,
    });
  }
  return episodes;
}

async function getZokoEpisodesByAniListId(
  anilistId: number,
  expectedEpisodes?: number
): Promise<{ origin: string; slug: string; episodes: AnimeEpisode[] } | null> {
  return cachedFetch(`zoko_eps:${anilistId}`, 10 * 60 * 1000, async () => {
    const media = await getAniListById(anilistId);
    const malId = media?.idMal;
    if (!malId) return null;

    let totalEps = media.nextAiringEpisode?.episode
      ? Math.max(0, media.nextAiringEpisode.episode - 1)
      : media.episodes || expectedEpisodes || 0;
    if (totalEps <= 0 && media.format === "MOVIE") totalEps = 1;
    if (totalEps <= 0) return null;

    const [probe, titles] = await Promise.all([
      fetchZokoPlayerPayload(malId, 1),
      fetchJikanEpisodeTitles(malId),
    ]);
    if (!probe?.src) return null;

    const episodes = buildZokoEpisodeList(
      malId,
      anilistId,
      totalEps,
      media.coverImage?.large || media.coverImage?.extraLarge,
      titles
    );
    return {
      origin: `zoko:${malId}:${anilistId}`,
      slug: `al-${anilistId}`,
      episodes,
    };
  });
}

async function getZokoEpisodeStream(
  uid: string,
  origin: string
): Promise<EpisodeStreamPayload | null> {
  const parts = origin.split(":");
  const malId = Number(parts[1]);
  const anilistId = Number(parts[2]);
  const epNum = Math.max(1, Number(uid.split("-").pop()) || 1);
  if (!Number.isFinite(malId) || !Number.isFinite(anilistId)) return null;

  const [payload, media, titles] = await Promise.all([
    fetchZokoPlayerPayload(malId, epNum),
    getAniListById(anilistId),
    fetchJikanEpisodeTitles(malId),
  ]);
  if (!payload?.src) return null;

  const zokoRef = `${ZOKO_BASE}/`;
  const proxiedStream = buildProxyUrl(payload.src, { ref: zokoRef });
  const backupStreamUrl =
    payload.backup_src && payload.backup_src !== payload.src
      ? buildProxyUrl(payload.backup_src, { ref: zokoRef })
      : undefined;
  const subtitles: SubtitleTrack[] = Array.isArray(payload.subtitles)
    ? payload.subtitles
        .filter((s) => typeof s?.src === "string" && s.src.startsWith("http"))
        .map((s) => ({
          src: buildProxyUrl(s.src!, { ref: zokoRef }),
          label: s.label || s.lang || "Subtitles",
          type: "vtt",
        }))
    : [];

  let skipData: EpisodeStreamPayload["episode"]["skipData"] | undefined;
  if (Array.isArray(payload.chapters) && payload.chapters.length > 0) {
    const op = payload.chapters.find((c) =>
      /op|opening|intro/i.test(c.title || "")
    );
    const ed = payload.chapters.find((c) =>
      /ed|ending|outro/i.test(c.title || "")
    );
    if (
      (op && typeof op.start === "number" && typeof op.end === "number") ||
      (ed && typeof ed.start === "number" && typeof ed.end === "number")
    ) {
      skipData = {
        op:
          op && typeof op.start === "number" && typeof op.end === "number"
            ? { startTime: op.start, endTime: op.end }
            : undefined,
        ed:
          ed && typeof ed.start === "number" && typeof ed.end === "number"
            ? { startTime: ed.start, endTime: ed.end }
            : undefined,
      };
    }
  }

  let totalEps = media?.nextAiringEpisode?.episode
    ? Math.max(0, media.nextAiringEpisode.episode - 1)
    : media?.episodes || epNum;
  if (totalEps < epNum) totalEps = epNum;

  const cover = media?.coverImage?.extraLarge || media?.coverImage?.large;
  const episodeList = buildZokoEpisodeList(
    malId,
    anilistId,
    totalEps,
    cover,
    titles
  );
  const englishTitle = media ? cleanEnglishTitle(media.title) : "Anime";

  return {
    episode: {
      _id: uid,
      uid,
      number: String(epNum),
      title: titles.get(epNum) || `Episode ${epNum}`,
      image: optimizeThumbUrl(payload.poster || cover),
      origin,
      streamUrl: proxiedStream,
      backupStreamUrl,
      subtitles,
      skipData,
    },
    episodeList,
    animeData: {
      _id: `al-${anilistId}`,
      title: englishTitle,
      link: `al-${anilistId}`,
      posterImage: { large: cover, medium: media?.coverImage?.large },
      synopsys: cleanSynopsis(media?.description),
      genres: media?.genres,
    },
  };
}

export async function getEpisodesByTitles(
  titles: string[],
  meta?: {
    anilistId?: number;
    year?: number | null;
    expectedEpisodes?: number | null;
    format?: string | null;
  }
): Promise<{
  origin: string;
  slug: string;
  episodes: AnimeEpisode[];
} | null> {
  const cleaned = Array.from(
    new Set(titles.map((t) => t.trim()).filter(Boolean))
  );
  if (cleaned.length === 0) return null;

  const cacheKey = `fast_eps_v3:${meta?.anilistId || 0}:${cleaned.join("|").toLowerCase()}`;
  return cachedFetch(cacheKey, 10 * 60 * 1000, async () => {
    const searchBatches = await Promise.all(cleaned.map((q) => searchAnime(q)));
    const dedupMap = new Map<string, AnimeSearchResult>();
    for (const batch of searchBatches) {
      for (const item of batch) {
        if (item?._id && !dedupMap.has(item._id)) {
          dedupMap.set(item._id, item);
        }
      }
    }

    const allCandidates = Array.from(dedupMap.values());
    const targets = cleaned.map((t) => normalizeTitle(t)).filter(Boolean);
    const scored = allCandidates
      .map((cand) => ({
        cand,
        score: scoreCandidate(cand, {
          targets,
          year: meta?.year,
          expectedEpisodes: meta?.expectedEpisodes,
          format: meta?.format,
        }),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);

    if (scored.length === 0) {
      scored.push(
        ...(await fetchDirectTitleCandidates(cleaned)).map((cand) => ({
          cand,
          score: scoreCandidate(cand, {
            targets,
            year: meta?.year,
            expectedEpisodes: meta?.expectedEpisodes,
            format: meta?.format,
          }),
        }))
      );
      scored.sort((a, b) => b.score - a.score);
    }

    let match: AnimeSearchResult | null = null;

    // Verify exact AniList ID via mappings on the strongest candidates in parallel.
    if (scored.length > 0) {
      if (meta?.anilistId) {
        const topCandidates =
          scored[0].score >= 180 ? scored.slice(0, 2) : scored.slice(0, 4);
        const mappingsList = await Promise.all(
          topCandidates.map((x) => fetchAnimeMappings(x.cand.link))
        );
        const exactIdx = mappingsList.findIndex(
          (m) => m?.anilist === meta.anilistId
        );
        if (exactIdx !== -1) {
          match = topCandidates[exactIdx].cand;
        } else {
          const best = scored[0];
          const yearCompatible =
            !meta.year ||
            !best.cand.animeSeason?.year ||
            Math.abs(best.cand.animeSeason.year - meta.year) <= 1;
          // Providers sometimes omit mappings. Keep a strong exact-title match
          // instead of showing an empty episode list, but reject loose matches.
          if (
            hasExactTitleMatch(best.cand, targets) &&
            yearCompatible &&
            best.score >= 110
          ) {
            match = best.cand;
          }
        }
      } else if (scored[0].score >= 90) {
        match = scored[0].cand;
      }
    }

    // Some older titles exist under an exact provider slug but are omitted
    // from the provider's fuzzy search index. Retry those slugs before giving up.
    if (!match) {
      const directCandidates = await fetchDirectTitleCandidates(cleaned);
      const directMatch = directCandidates.find((candidate) => {
        const mappingMatches = candidate.mappings?.anilist === meta?.anilistId;
        const yearCompatible =
          !meta?.year ||
          !candidate.animeSeason?.year ||
          Math.abs(candidate.animeSeason.year - meta.year) <= 1;
        return (
          mappingMatches ||
          (hasExactTitleMatch(candidate, targets) && yearCompatible)
        );
      });
      if (directMatch) match = directMatch;
    }

    if (match?._id) {
      const episodes = dedupeAndSortEpisodes(await fetchEpisodeList(match._id));
      if (episodes.length > 0) {
        return {
          origin: match._id,
          slug: match.link,
          episodes,
        };
      }
    }

    if (meta?.anilistId) {
      return getZokoEpisodesByAniListId(
        meta.anilistId,
        meta.expectedEpisodes ?? undefined
      );
    }
    return null;
  });
}

export async function getAnimeBySlug(slug: string): Promise<{
  anime: AnimeDetail | null;
  episodes: AnimeEpisode[];
}> {
  return cachedFetch(`anime:${slug}`, 10 * 60 * 1000, async () => {
    const res = await fetch(`${AP_BASE}/anime/${encodeURIComponent(slug)}`, {
      headers: AP_HEADERS,
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return { anime: null, episodes: [] };
    const json = await res.json();
    const anime: AnimeDetail | null = json?.data ?? null;
    if (!anime?._id) return { anime: null, episodes: [] };

    const epRes = await fetch(
      `${AP_BASE}/anime/${encodeURIComponent(anime._id)}/episode`,
      {
        headers: AP_HEADERS,
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(6000),
      }
    );
    const epJson = epRes.ok ? await epRes.json() : { data: [] };
    const rawEps: AnimeEpisode[] = Array.isArray(epJson?.data)
      ? epJson.data
      : [];
    const episodes = dedupeAndSortEpisodes(rawEps);

    return { anime, episodes };
  });
}

function toApStreamUrl(raw?: string): string {
  if (!raw) return "";
  return raw.startsWith("http")
    ? raw
    : `${AP_STREAM_BASE}/m3u8?url=${encodeURIComponent(raw)}`;
}

async function resolveZokoFallbackForAp(
  uid: string,
  origin: string,
  opts?: {
    slug?: string;
    epNumber?: string;
    anilistId?: number;
  }
): Promise<EpisodeStreamPayload | null> {
  try {
    let anilistId = opts?.anilistId;
    if (!anilistId && opts?.slug?.startsWith("id-")) {
      const parsed = Number(opts.slug.slice(3));
      if (Number.isFinite(parsed) && parsed > 0) anilistId = parsed;
    }
    if (!anilistId) {
      const mappings = await fetchAnimeMappings(origin);
      if (mappings?.anilist) anilistId = mappings.anilist;
    }
    if (!anilistId) return null;

    let epNum = opts?.epNumber ? parseInt(opts.epNumber, 10) : NaN;
    if (!Number.isFinite(epNum) || epNum <= 0) {
      const eps = await fetchEpisodeList(origin);
      const found = eps.find((e) => e.uid === uid);
      if (found) {
        epNum = parseInt(found.number, 10);
      }
    }
    if (!Number.isFinite(epNum) || epNum <= 0) return null;

    const media = await getAniListById(anilistId);
    const malId = media?.idMal;
    if (!malId) return null;

    return getZokoEpisodeStream(
      `zoko-${malId}-${epNum}`,
      `zoko:${malId}:${anilistId}`
    );
  } catch {
    return null;
  }
}

async function isApStreamAlive(streamUrl: string): Promise<boolean> {
  if (!streamUrl) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(streamUrl, {
      headers: AP_HEADERS,
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const reader = res.body?.getReader();
    if (!reader) return res.ok;
    const { value } = await reader.read();
    void reader.cancel().catch(() => {});
    if (!value) return false;
    const prefix = new TextDecoder().decode(value).trimStart();
    return prefix.startsWith("#EXTM3U");
  } catch {
    return false;
  }
}

export async function getEpisodeStream(
  uid: string,
  origin: string,
  opts?: {
    slug?: string;
    epNumber?: string;
    fresh?: boolean;
    preferZoko?: boolean;
  }
): Promise<EpisodeStreamPayload | null> {
  const load = async (): Promise<EpisodeStreamPayload | null> => {
    if (origin.startsWith("zoko:")) {
      return getZokoEpisodeStream(uid, origin);
    }

    if (opts?.preferZoko) {
      const zoko = await resolveZokoFallbackForAp(uid, origin, {
        slug: opts.slug,
        epNumber: opts.epNumber,
      });
      if (zoko) return zoko;
    }

    let data: {
      episode?: {
        _id: string;
        uid: string;
        number?: string | number;
        title?: string;
        image?: string;
        origin: string;
        streamLink?: string;
        directUrl?: string;
        subData?: SubtitleTrack[];
        skipData?: EpisodeStreamPayload["episode"]["skipData"];
      };
      episodeList?: AnimeEpisode[];
      animeData?: AnimeDetail;
    } | null = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(
          `${AP_BASE}/ep/${encodeURIComponent(uid)}?origin=${encodeURIComponent(origin)}`,
          {
            headers: AP_HEADERS,
            cache: "no-store",
            signal: AbortSignal.timeout(7000),
          }
        );
        if (res.ok) {
          const json = await res.json();
          if (json?.data?.episode) {
            data = json.data;
            break;
          }
        }
        if (res.status < 500 && res.status !== 429) break;
      } catch {
        // retry on transient network/timeout error
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 180));
      }
    }

    const ep = data?.episode;
    const primaryRaw = ep?.streamLink || ep?.directUrl;
    const streamUrl = toApStreamUrl(primaryRaw);
    const secondaryRaw =
      ep?.streamLink && ep?.directUrl && ep.streamLink !== ep.directUrl
        ? ep.directUrl
        : undefined;
    const backupStreamUrl = toApStreamUrl(secondaryRaw) || undefined;

    const apAlive = streamUrl ? await isApStreamAlive(streamUrl) : false;
    let promotedBackup = false;
    if (!ep || !streamUrl || !apAlive) {
      if (ep && backupStreamUrl && (await isApStreamAlive(backupStreamUrl))) {
        promotedBackup = true;
      } else {
        const zoko = await resolveZokoFallbackForAp(uid, origin, {
          slug: opts?.slug,
          epNumber:
            ep?.number !== undefined ? String(ep.number) : opts?.epNumber,
          anilistId: data?.animeData?.mappings?.anilist,
        });
        if (zoko) return zoko;
      }
    }

    if (!ep || !streamUrl) return null;

    const resolvedStreamUrl = apAlive
      ? streamUrl
      : promotedBackup && backupStreamUrl
        ? backupStreamUrl
        : streamUrl;
    const resolvedBackupUrl = apAlive ? backupStreamUrl : undefined;

    const subtitles: SubtitleTrack[] = Array.isArray(ep.subData)
      ? ep.subData.filter(
          (s: SubtitleTrack) =>
            s?.type === "vtt" &&
            typeof s?.src === "string" &&
            s.src.startsWith("http")
        )
      : [];

    const englishTitle =
      data?.animeData?.alternativeTitle?.english ||
      data?.animeData?.title ||
      "Anime";

    const rawList: AnimeEpisode[] = Array.isArray(data?.episodeList)
      ? data.episodeList
      : [];
    const episodeList = dedupeAndSortEpisodes(rawList);

    return {
      episode: {
        _id: ep._id,
        uid: ep.uid,
        number: String(ep.number ?? ""),
        title: ep.title,
        image: optimizeThumbUrl(ep.image),
        origin: ep.origin,
        streamUrl: resolvedStreamUrl,
        backupStreamUrl: resolvedBackupUrl,
        subtitles,
        skipData: ep.skipData ?? undefined,
      },
      episodeList,
      animeData: {
        ...(data?.animeData as AnimeDetail),
        title: englishTitle,
      },
    };
  };

  if (opts?.fresh || opts?.preferZoko) {
    return load();
  }

  return cachedFetch(
    `ep_v2:${origin}:${uid}:${opts?.slug || ""}:${opts?.epNumber || ""}`,
    45 * 1000,
    load
  );
}
