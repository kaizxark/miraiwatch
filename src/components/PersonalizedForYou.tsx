"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, SlidersHorizontal } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import AnimeCard from "@/components/AnimeCard";

interface RecItem {
  id: number;
  title: string;
  image: string;
  score: string | null;
  subtitle: string;
}

export default function PersonalizedForYou() {
  const { user, profile, loading } = useAuth();
  const [items, setItems] = useState<RecItem[]>([]);
  const [loadedKey, setLoadedKey] = useState<string>("");

  const genres = profile?.favorite_genres ?? [];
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

    const controller = new AbortController();

    const query = `
      query ($genres: [String]) {
        Page(page: 1, perPage: 12) {
          media(type: ANIME, genre_in: $genres, isAdult: false, sort: POPULARITY_DESC) {
            id
            title { english romaji }
            coverImage { extraLarge large }
            averageScore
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
            averageScore: number | null;
            format: string | null;
            episodes: number | null;
            seasonYear: number | null;
          }) => ({
            id: m.id,
            title: (m.title.english || m.title.romaji || "Untitled").trim(),
            image: m.coverImage.extraLarge || m.coverImage.large,
            score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
            subtitle: [
              m.format,
              m.episodes ? `${m.episodes} eps` : null,
              m.seasonYear,
            ]
              .filter(Boolean)
              .join(" · "),
          })
        );
        setItems(mapped);
        setLoadedKey(genres.join(","));
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadedKey(genres.join(","));
      });

    return () => controller.abort();
  }, [user, genres.join(",")]);

  if (loading || !user) return null;

  if (genres.length === 0) {
    return (
      <section className="rounded-2xl border border-[#1f2a40] bg-gradient-to-r from-[#0d121d] via-[#101829] to-[#0d121d] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#38bdf8]/15 text-[#38bdf8]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-[#f8fafc]">
                Personalise your feed, {displayName}
              </h2>
              <p className="text-xs text-[#94a3b8]">
                Pick your favourite anime genres in your profile to unlock tailored picks here.
              </p>
            </div>
          </div>
          <Link
            href="/profile"
            className="mw-interactive inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-4 py-2 text-xs font-bold text-[#38bdf8] transition hover:bg-[#38bdf8]/25"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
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

      {loadedKey !== genres.join(",") && items.length === 0 ? (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="aspect-[2/3] animate-pulse rounded-xl bg-[#0d121d] border border-[#1f2a40]"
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
                subtitle={item.subtitle || undefined}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
