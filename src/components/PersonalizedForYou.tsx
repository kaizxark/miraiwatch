"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import AnimeCard from "@/components/AnimeCard";
import {
  setAnimePreview,
  type CachedAnimePreview,
} from "@/lib/client-anime-cache";

interface RecItem {
  id: number;
  title: string;
  image: string;
  score: string | null;
  subtitle: string;
  preview: CachedAnimePreview;
}

const recMemoryCache = new Map<string, RecItem[]>();

export default function PersonalizedForYou() {
  const { user, profile, loading } = useAuth();
  const [items, setItems] = useState<RecItem[]>([]);
  const [loadedKey, setLoadedKey] = useState<string>("");

  const genres = profile?.favorite_genres ?? [];
  const genresKey = genres.slice(0, 3).join(",");
  const displayName =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "you";

  useEffect(() => {
    if (!user || genres.length === 0) {
      return;
    }

    const memHit = recMemoryCache.get(genresKey);
    if (memHit) {
      const t = window.setTimeout(() => {
        setItems(memHit);
        setLoadedKey(genresKey);
      }, 0);
      return () => window.clearTimeout(t);
    }

    try {
      const raw = sessionStorage.getItem(`mw_recs_${genresKey}`);
      if (raw) {
        const parsed = JSON.parse(raw) as RecItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          recMemoryCache.set(genresKey, parsed);
          for (const it of parsed) {
            if (it.preview) setAnimePreview(it.preview);
          }
          const t = window.setTimeout(() => {
            setItems(parsed);
            setLoadedKey(genresKey);
          }, 0);
          return () => window.clearTimeout(t);
        }
      }
    } catch {
      // ignore storage errors
    }

    const controller = new AbortController();

    const query = `
      query ($genres: [String]) {
        Page(page: 1, perPage: 12) {
          media(type: ANIME, genre_in: $genres, isAdult: false, sort: POPULARITY_DESC) {
            id
            title { english romaji }
            coverImage { extraLarge large }
            bannerImage
            description(asHtml: false)
            averageScore
            genres
            format
            episodes
            seasonYear
          }
        }
      }
    `;

    fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables: { genres: genres.slice(0, 3) } }),
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((json) => {
        const media = json?.data?.Page?.media ?? [];
        const mapped: RecItem[] = media.map(
          (m: {
            id: number;
            title: { english?: string | null; romaji: string };
            coverImage: { extraLarge?: string; large: string };
            bannerImage?: string | null;
            description?: string | null;
            averageScore: number | null;
            genres?: string[];
            format: string | null;
            episodes: number | null;
            seasonYear: number | null;
          }) => {
            const title = (m.title.english || m.title.romaji || "Untitled").trim();
            const image = m.coverImage.extraLarge || m.coverImage.large;
            const score = m.averageScore ? (m.averageScore / 10).toFixed(1) : null;
            const preview: CachedAnimePreview = {
              id: m.id,
              title,
              romaji: m.title.romaji,
              poster: image,
              bannerImage: m.bannerImage ?? null,
              description: m.description ?? null,
              score,
              format: m.format,
              episodes: m.episodes,
              seasonYear: m.seasonYear,
              genres: m.genres,
            };
            setAnimePreview(preview);
            return {
              id: m.id,
              title,
              image,
              score,
              preview,
              subtitle: [
                m.format,
                m.episodes ? `${m.episodes} eps` : null,
                m.seasonYear,
              ]
                .filter(Boolean)
                .join(" · "),
            };
          }
        );
        if (mapped.length > 0) {
          recMemoryCache.set(genresKey, mapped);
          try {
            sessionStorage.setItem(`mw_recs_${genresKey}`, JSON.stringify(mapped));
          } catch {
            // ignore quota errors
          }
        }
        setItems(mapped);
        setLoadedKey(genresKey);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadedKey(genresKey);
      });

    return () => controller.abort();
  }, [user, genresKey, genres.length]);

  if (loading || !user) return null;

  if (genres.length === 0) {
    return (
      <section className="apple-glass rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="apple-glass-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#7dd3fc]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-[#f8fafc]">
                Personalise your feed, {displayName}
              </h2>
              <p className="text-xs text-white/60">
                Pick your favourite anime genres in your profile to unlock tailored picks here.
              </p>
            </div>
          </div>
          <Link
            href="/profile"
            className="mw-interactive apple-glass-pill inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white transition hover:bg-white/[0.14]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#7dd3fc]" />
            Choose genres
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3.5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38bdf8]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Personalised for {displayName}</span>
          </div>
          <h2 className="text-base font-semibold tracking-tight text-[#f8fafc] sm:text-xl md:text-2xl">
            Because you like {genres.slice(0, 2).join(" & ")}
          </h2>
        </div>
        <Link
          href="/profile"
          className="text-xs font-semibold text-[#94a3b8] hover:text-[#38bdf8] transition"
        >
          Tune genres
        </Link>
      </div>

      {loadedKey !== genresKey && items.length === 0 ? (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="aspect-[2/3] animate-pulse rounded-2xl bg-white/[0.05] border border-white/10"
            />
          ))}
        </div>
      ) : (
        <div className="no-scrollbar -mx-4 -mt-2 flex gap-3.5 overflow-x-auto px-4 pt-2 pb-2 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 xl:-mx-14 xl:px-14">
          {items.map((item) => (
            <div key={item.id} className="w-[140px] sm:w-[165px] shrink-0">
              <AnimeCard
                title={item.title}
                image={item.image}
                href={`/anime/id-${item.id}`}
                score={item.score}
                preview={item.preview}
                subtitle={item.subtitle || undefined}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
